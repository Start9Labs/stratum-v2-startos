# Both SRI binaries in one image, so one build serves both daemons.
FROM stratumv2/jd_client_sv2:v0.10.0 AS jdc

FROM stratumv2/translator_sv2:v0.10.0
COPY --from=jdc /app/jd_client_sv2 /app/jd_client_sv2
