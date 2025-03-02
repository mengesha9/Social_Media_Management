FROM --platform=linux/amd64 golang:1.22-bullseye as build

ENV GOCACHE=/go/build-cache
ENV CGO_ENABLED=0

WORKDIR /go/src/app

RUN --mount=type=cache,target=/go/pkg/mod \
    go install github.com/cespare/reflex@latest

COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod \
    go mod download

COPY . .

RUN --mount=type=cache,target=/go/build-cache \
    go build -ldflags="-s -w" -o /go/bin/app

FROM --platform=linux/amd64 golang:1.22-bullseye as dev
COPY --from=build /go/bin/reflex /usr/local/bin/reflex

COPY .env /
WORKDIR /go/src/app
COPY . .
EXPOSE 8080

RUN echo '#!/bin/sh\nset -e\ngo build -o /tmp/app && /tmp/app' > /usr/local/bin/build-and-run.sh && \
    chmod +x /usr/local/bin/build-and-run.sh

CMD ["reflex", "-r", "\\.go$", "-s", "--", "/usr/local/bin/build-and-run.sh"]

FROM --platform=linux/amd64 gcr.io/distroless/static-debian11 as prod
COPY --from=build /go/bin/app /app
COPY .env /
EXPOSE 8080
CMD ["/app"]