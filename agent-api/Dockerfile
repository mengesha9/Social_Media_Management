FROM golang:1.24-alpine as build

RUN apk add --no-cache git

WORKDIR /go/src/app

COPY go.* ./
RUN go mod download

COPY . .
RUN go mod tidy

RUN CGO_ENABLED=0 GOOS=linux go build -o /go/bin/app

FROM alpine:3.19 as dev

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=build --chown=appuser:appgroup /go/bin/app /app

USER appuser:appgroup
EXPOSE 8080
CMD ["/app"]

FROM gcr.io/distroless/static-debian11 as prod

COPY --from=build --chown=65532:65532 /go/bin/app /app
USER 65532:65532
EXPOSE 8080
CMD ["/app"]