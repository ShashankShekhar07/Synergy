"""UDISE+ report-card fetching where a person answers the CAPTCHA.

Flow: /kys/session opens the search page and returns the CAPTCHA image; the user
types the answer in the Synergy app; /kys/submit fills the form, opens the
report card and returns its HTML.
"""
import os
import re
import threading
import time
import uuid

from flask import Blueprint, jsonify, request
from selenium import webdriver
from selenium.common.exceptions import TimeoutException, WebDriverException
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

kys = Blueprint("kys", __name__)

START_URL = os.getenv("KYS_START_URL", "https://kys.udiseplus.gov.in/")
REPORT_CARD_BASE = os.getenv("KYS_REPORT_CARD_BASE", "https://kys.udiseplus.gov.in/#/reportcard/")
HEADLESS = os.getenv("KYS_HEADLESS", "1") != "0"
SESSION_TTL_SECONDS = 300
MAX_SESSIONS = int(os.getenv("KYS_MAX_SESSIONS", "5"))
# Visible-browser fallback for /fetch-school-data; off unless explicitly enabled.
MANUAL_ENABLED = os.getenv("KYS_MANUAL_ENABLED", "0") == "1"

# Selectors are tried in order; adjust here if the UDISE+ page layout changes.
CAPTCHA_IMAGE = ["img.captreImg", ".captchaArea img"]
CAPTCHA_REFRESH = [".refrehbtn", ".captchaArea .refrehbtn"]
UDISE_INPUT = [
    "input[formcontrolname*='udise' i]",
    "input[placeholder*='UDISE' i]",
    "input[name*='udise' i]",
]
CAPTCHA_INPUT = [
    "input[formcontrolname*='captcha' i]",
    "input[placeholder*='captcha' i]",
    "input[name*='captcha' i]",
]
SUBMIT_BUTTON = ["button[type='submit']", ".purpleBtn"]
KNOW_MORE_LINK = [".btn.blueBtn", "a.blueBtn", "a[href*='reportcard']", "a[href*='schooldetail']"]
REPORT_CARD = ["#schoolReportCard"]
ERROR_MESSAGE = [".text-danger", ".error", ".alert-danger", ".toast-message"]

_sessions = {}
_lock = threading.Lock()


def _new_driver(headless=HEADLESS):
    options = webdriver.ChromeOptions()
    if headless:
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1366,900")
    options.add_argument("--disable-gpu")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    if os.getenv("CHROME_BIN"):
        options.binary_location = os.environ["CHROME_BIN"]
    driver_path = os.getenv("CHROMEDRIVER_PATH")
    service = Service(driver_path) if driver_path else Service()
    return webdriver.Chrome(service=service, options=options)


def _first(driver, selectors, timeout=0):
    """Return the first visible element matching any selector, waiting up to `timeout` seconds."""
    deadline = time.time() + timeout
    while True:
        for css in selectors:
            for element in driver.find_elements(By.CSS_SELECTOR, css):
                if element.is_displayed():
                    return element
        if time.time() >= deadline:
            return None
        time.sleep(0.3)


def _visible_inputs(driver):
    return [e for e in driver.find_elements(By.CSS_SELECTOR, "input.form-control, input[type='text']") if e.is_displayed()]


def _captcha_src(driver, previous=None, timeout=10):
    """Wait for the CAPTCHA image (and for it to change after a refresh) and return its data URL."""
    deadline = time.time() + timeout
    while time.time() < deadline:
        image = _first(driver, CAPTCHA_IMAGE)
        src = image.get_attribute("src") if image else None
        if src and src.startswith("data:image") and src != previous:
            return src
        time.sleep(0.3)
    return None


def _open_report_card(driver, know_more_link):
    """Follow the search result's link to the report card; returns its HTML and text, or None."""
    # Result links look like "#/schooldetail/<schoolId>/<yearId>"; the report card is "#/reportcard/<schoolId>/<yearId>".
    href = know_more_link.get_attribute("href") or ""
    ids = re.search(r"(\d+)/(\d+)/?$", href.split("?", 1)[0])
    if ids:
        driver.get(f"{REPORT_CARD_BASE}{ids.group(1)}/{ids.group(2)}")
    else:
        driver.execute_script("arguments[0].click();", know_more_link)

    report = _first(driver, REPORT_CARD, timeout=20)
    if not report:
        return None
    time.sleep(1)
    return {"school_data": driver.page_source, "school_text": report.text}


def _close(session_id):
    with _lock:
        entry = _sessions.pop(session_id, None)
    if entry:
        try:
            entry["driver"].quit()
        except WebDriverException:
            pass


def _purge_expired():
    now = time.time()
    with _lock:
        expired = [sid for sid, s in _sessions.items() if now - s["created"] > SESSION_TTL_SECONDS]
    for sid in expired:
        _close(sid)


def _get(session_id):
    with _lock:
        return _sessions.get(session_id)


@kys.route("/kys/session", methods=["POST"])
def start_session():
    _purge_expired()
    school_id = str((request.json or {}).get("school_id", "")).strip()
    if not school_id.isdigit() or len(school_id) != 11:
        return jsonify({"error": "A valid 11-digit UDISE code is required."}), 400
    with _lock:
        if len(_sessions) >= MAX_SESSIONS:
            return jsonify({"error": "Too many analyses in progress. Please try again in a few minutes."}), 429

    driver = _new_driver()
    try:
        driver.get(START_URL)
        captcha = _captcha_src(driver, timeout=20)
        if not captcha:
            driver.quit()
            return jsonify({"error": "The UDISE+ page did not show a CAPTCHA. It may be down or its layout changed."}), 502
    except (TimeoutException, WebDriverException) as e:
        driver.quit()
        return jsonify({"error": f"Could not open the UDISE+ page: {e.msg if hasattr(e, 'msg') else e}"}), 502

    session_id = uuid.uuid4().hex
    with _lock:
        _sessions[session_id] = {"driver": driver, "school_id": school_id, "created": time.time(), "captcha": captcha}
    return jsonify({"session_id": session_id, "captcha_image": captcha, "expires_in": SESSION_TTL_SECONDS})


@kys.route("/kys/captcha", methods=["POST"])
def refresh_captcha():
    entry = _get((request.json or {}).get("session_id", ""))
    if not entry:
        return jsonify({"error": "This session has expired. Start again."}), 404
    driver = entry["driver"]
    button = _first(driver, CAPTCHA_REFRESH)
    if button:
        driver.execute_script("arguments[0].click();", button)
    captcha = _captcha_src(driver, previous=entry["captcha"]) or _captcha_src(driver)
    if not captcha:
        return jsonify({"error": "Could not load a new CAPTCHA."}), 502
    entry["captcha"] = captcha
    return jsonify({"captcha_image": captcha})


@kys.route("/kys/submit", methods=["POST"])
def submit():
    body = request.json or {}
    session_id = body.get("session_id", "")
    answer = str(body.get("captcha", "")).strip()
    entry = _get(session_id)
    if not entry:
        return jsonify({"error": "This session has expired. Start again."}), 404
    if not answer:
        return jsonify({"error": "Enter the CAPTCHA text."}), 400

    driver = entry["driver"]
    try:
        inputs = _visible_inputs(driver)
        udise_field = _first(driver, UDISE_INPUT) or (inputs[0] if len(inputs) > 0 else None)
        captcha_field = _first(driver, CAPTCHA_INPUT) or (inputs[1] if len(inputs) > 1 else None)
        if not udise_field or not captcha_field:
            _close(session_id)
            return jsonify({"error": "Could not find the UDISE code or CAPTCHA fields on the page."}), 502

        udise_field.clear()
        udise_field.send_keys(entry["school_id"])
        captcha_field.clear()
        captcha_field.send_keys(answer)

        button = _first(driver, SUBMIT_BUTTON)
        if not button:
            _close(session_id)
            return jsonify({"error": "Could not find the search button on the page."}), 502
        driver.execute_script("arguments[0].click();", button)

        link = _first(driver, KNOW_MORE_LINK, timeout=12)
        if not link:
            error = _first(driver, ERROR_MESSAGE)
            message = error.text.strip() if error and error.text.strip() else "No school was found. The CAPTCHA may be wrong."
            new_captcha = _captcha_src(driver, previous=entry["captcha"], timeout=5)
            if new_captcha:
                entry["captcha"] = new_captcha
            return jsonify({"error": message, "retry": True, "captcha_image": entry["captcha"]}), 422

        result = _open_report_card(driver, link)
        _close(session_id)
        if not result:
            return jsonify({"error": "The report card did not load."}), 502
        return jsonify(result)
    except (TimeoutException, WebDriverException) as e:
        _close(session_id)
        return jsonify({"error": f"Browser error while fetching the report card: {e.msg if hasattr(e, 'msg') else e}"}), 502


MANUAL_TIMEOUT_SECONDS = int(os.getenv("KYS_MANUAL_TIMEOUT", "180"))


@kys.route("/fetch-school-data", methods=["POST"])
def fetch_school_data():
    """Local, Python-only flow: opens a visible Chrome window, fills the UDISE code and
    waits for the person at this computer to type the CAPTCHA and click Search there."""
    school_id = str((request.json or {}).get("school_id", "")).strip()
    if not school_id.isdigit() or len(school_id) != 11:
        return jsonify({"error": "A valid 11-digit UDISE code is required."}), 400

    if not MANUAL_ENABLED:
        return jsonify({"error": "Enter the CAPTCHA in the app to analyze a school."}), 400

    driver = _new_driver(headless=False)
    try:
        driver.get(START_URL)
        if not _captcha_src(driver, timeout=20):
            return jsonify({"error": "The UDISE+ page did not show a CAPTCHA. It may be down or its layout changed."}), 502

        inputs = _visible_inputs(driver)
        udise_field = _first(driver, UDISE_INPUT) or (inputs[0] if inputs else None)
        captcha_field = _first(driver, CAPTCHA_INPUT) or (inputs[1] if len(inputs) > 1 else None)
        if not udise_field:
            return jsonify({"error": "Could not find the UDISE code field on the page."}), 502
        udise_field.clear()
        udise_field.send_keys(school_id)
        if captcha_field:
            captcha_field.click()

        print(f"[fetch-school-data] Type the CAPTCHA in the Chrome window and click Search "
              f"(waiting up to {MANUAL_TIMEOUT_SECONDS}s)...", flush=True)
        link = _first(driver, KNOW_MORE_LINK, timeout=MANUAL_TIMEOUT_SECONDS)
        if not link:
            return jsonify({"error": "Timed out waiting for the CAPTCHA to be entered and Search to be clicked."}), 408

        result = _open_report_card(driver, link)
        if not result:
            return jsonify({"error": "The report card did not load."}), 502
        return jsonify(result)
    except (TimeoutException, WebDriverException) as e:
        return jsonify({"error": f"Browser error while fetching the report card: {e.msg if hasattr(e, 'msg') else e}"}), 502
    finally:
        driver.quit()


@kys.route("/kys/session/<session_id>", methods=["DELETE"])
def cancel(session_id):
    _close(session_id)
    return jsonify({"ok": True})
