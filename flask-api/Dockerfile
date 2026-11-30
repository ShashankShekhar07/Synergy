FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium chromium-driver fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements-deploy.txt .
RUN pip install --no-cache-dir -r requirements-deploy.txt

COPY app.py kys_session.py model.pkl scaler.pkl multi_output_model.pkl ./

ENV CHROME_BIN=/usr/bin/chromium \
    CHROMEDRIVER_PATH=/usr/bin/chromedriver \
    KYS_HEADLESS=1 \
    KYS_MANUAL_ENABLED=0 \
    KYS_MAX_SESSIONS=1 \
    PORT=10000

# One worker: browser sessions are kept in memory between the CAPTCHA and submit requests.
CMD gunicorn --workers 1 --threads 4 --timeout 300 --bind 0.0.0.0:$PORT app:app
