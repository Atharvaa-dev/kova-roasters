# syntax=docker/dockerfile:1
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY frontend/ ./
ARG VITE_PORTFOLIO_DEMO=false
ENV VITE_API_MODE=http VITE_API_BASE_URL=/api/v1 VITE_SHOW_DEMO_CREDS=false
RUN npm run build

FROM eclipse-temurin:21-jdk-jammy AS backend-build
WORKDIR /app
COPY pom.xml ./
COPY --chmod=755 mvnw ./
COPY .mvn .mvn
COPY src/main ./src/main
COPY --from=frontend-build /app/frontend/dist ./frontend/dist
RUN --mount=type=cache,target=/root/.m2 \
    ./mvnw -B -ntp package -Pbundle-frontend -Dmaven.test.skip=true

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S -g 10001 kova && adduser -S -D -H -u 10001 -G kova kova
COPY --from=backend-build /app/target/*.jar /app/app.jar
ENV SPRING_PROFILES_ACTIVE=mysql
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=5 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:9085/actuator/health/readiness"]
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
