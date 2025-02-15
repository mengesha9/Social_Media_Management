FROM timberio/vector:0.34.0-debian

USER root

# Install necessary packages
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY config/vector.toml /etc/vector/vector.toml

# Ensure vector user has access to docker socket
RUN chmod 666 /var/run/docker.sock || true

CMD ["--config", "/etc/vector/vector.toml"] 