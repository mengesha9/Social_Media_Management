FROM python:3.11-slim AS builder

# Set environment variables to avoid interactive prompts
ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PIP_NO_CACHE_DIR=0
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Install system dependencies - combine all apt operations
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    wget \
    gnupg \
    curl \
    gcc \
    python3-dev \
    libglib2.0-0 \
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libdbus-1-3 \
    libxcb1 \
    libxkbcommon0 \
    libx11-6 \
    libxcomposite1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libpango-1.0-0 \
    libcairo2 \
    libasound2 \
    && rm -rf /var/lib/apt/lists/*

# Create user early to avoid later chown
RUN groupadd -r scrapperuser && useradd -r -g scrapperuser -m -d /home/scrapperuser scrapperuser

# Install Python dependencies
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install Playwright and browsers in a way that persists
RUN pip install playwright && \
    mkdir -p /ms-playwright && \
    playwright install --with-deps chromium && \
    playwright install-deps chromium && \
    chown -R scrapperuser:scrapperuser /ms-playwright

# Copy application code
COPY --chown=scrapperuser:scrapperuser . /app/

# Set permissions
RUN chown -R scrapperuser:scrapperuser /app

# Development stage
FROM builder AS dev

# Expose the port your application runs on
EXPOSE 5055

USER scrapperuser

# Set the default command to run your application with hot reload in development
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "5055", "--reload"]

# Production stage
FROM builder AS prod

# Expose the port your application runs on
EXPOSE 5055

USER scrapperuser

# Set the default command to run your application
CMD ["python", "server.py"]
