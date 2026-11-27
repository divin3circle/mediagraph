import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  transpilePackages: ["@media-graph/shared"],
  images: {
    unoptimized: true,
  },
  // Firebase 13 pulls Node-only transitive deps (@grpc, OpenTelemetry) into the
  // server graph; requiring them from node_modules avoids broken vendor chunks.
  serverExternalPackages: [
    "@grpc/grpc-js",
    "@grpc/proto-loader",
    "@opentelemetry/api",
    "@opentelemetry/api-logs",
    "@opentelemetry/browser-api",
    "@opentelemetry/browser-instrumentation",
    "@opentelemetry/core",
    "@opentelemetry/exporter-logs-otlp-http",
    "@opentelemetry/exporter-trace-otlp-proto",
    "@opentelemetry/instrumentation",
    "@opentelemetry/instrumentation-document-load",
    "@opentelemetry/instrumentation-fetch",
    "@opentelemetry/instrumentation-xml-http-request",
    "@opentelemetry/otlp-exporter-base",
    "@opentelemetry/otlp-transformer",
    "@opentelemetry/resources",
    "@opentelemetry/sdk-logs",
    "@opentelemetry/sdk-metrics",
    "@opentelemetry/sdk-trace",
    "@opentelemetry/semantic-conventions",
    "@opentelemetry/web-common",
  ],
}

export default nextConfig
