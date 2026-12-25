FROM denoland/deno:2.9.10
WORKDIR /app
COPY deno.json deno.lock ./
RUN deno install
COPY . .
RUN deno cache main.ts
USER deno
EXPOSE 3000
CMD ["run", "-NER", "main.ts"]
