FROM golang:alpine AS builder

RUN apk add --no-cache git bash openssh ca-certificates

ARG TERRAFORM_REF=main
ENV TF_DEV=true
ENV TF_RELEASE=1

WORKDIR /src/terraform
RUN git clone --depth 1 --branch "${TERRAFORM_REF}" \
    https://github.com/hashicorp/terraform.git . \
    && /bin/bash ./scripts/build.sh

FROM alpine:3.22

RUN apk add --no-cache ca-certificates git openssh
COPY --from=builder /go/bin/terraform /usr/local/bin/terraform

ENTRYPOINT ["sh"]
