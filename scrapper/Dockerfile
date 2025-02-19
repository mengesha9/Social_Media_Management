# syntax=docker/dockerfile:1.4
FROM --platform=linux/amd64 python:3.11-slim AS builder

# Install system dependencies with specific architecture handling
RUN apt-get update && apt-get install -y --no-install-recommends \
    wget \
    gnupg \
    && rm -rf /var/lib/apt/lists/*

# Add Chrome repository and install Chrome
RUN wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | apt-key add - \
    && echo "deb [arch=amd64] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
    google-chrome-stable \
    fonts-ipafont-gothic \
    fonts-wqy-zenhei \
    fonts-thai-tlwg \
    fonts-kacst \
    fonts-symbola \
    fonts-noto \
    fonts-freefont-ttf \
    && rm -rf /var/lib/apt/lists/*

# Install Playwright system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements first for better caching
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install Playwright browsers
RUN playwright install chromium

RUN mkdir -p /chrome-user-data

ENV CHROME_USER_DATA_DIR=/chrome-user-data

# Copy application code
COPY . .

# Development stage
FROM builder AS dev
ENV PYTHONUNBUFFERED=1
ENV PORT=5058

CMD ["python", "code.py"]

# Production stage
FROM builder AS prod
ENV PYTHONUNBUFFERED=1
ENV PORT=5058

CMD ["uvicorn", "code:app", "--host", "0.0.0.0", "--port", "5058"] 