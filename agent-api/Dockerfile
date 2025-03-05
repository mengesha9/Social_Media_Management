FROM --platform=linux/amd64 golang:1.22 as build
WORKDIR /go/src/app
COPY go.* ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /go/bin/app

FROM --platform=linux/amd64 gcr.io/distroless/static-debian11 as dev

COPY --from=build --chown=65532:65532 /go/bin/app /app
COPY --chown=65532:65532 .env /
USER 65532:65532
EXPOSE 8080
CMD ["/app"]

FROM --platform=linux/amd64 gcr.io/distroless/static-debian11 as prod

COPY --from=build --chown=65532:65532 /go/bin/app /app
COPY --chown=65532:65532 .env /
USER 65532:65532
EXPOSE 8080
CMD ["/app"]