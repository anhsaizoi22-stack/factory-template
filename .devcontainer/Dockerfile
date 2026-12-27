# Ảnh này có sẵn Node và đúng bản Chromium mà Playwright cần.
FROM mcr.microsoft.com/playwright:v1.66.0-noble
RUN apt-get -o Acquire::Retries=5 update \
 && apt-get -o Acquire::Retries=5 install -y --no-install-recommends git gh ripgrep python3-venv \
 && rm -rf /var/lib/apt/lists/*
# Hai máy quét: bản phát hành chính thức trên GitHub, ghim mã SHA-256. Không biên dịch bằng Go vì module Go
# tải qua storage.googleapis.com, có mạng không tới được từ trong Docker.
ARG TARGETARCH
RUN set -eu; \
    case "$TARGETARCH" in \
      amd64) BL=x64; BL_SHA=c174b42d7aa60caf58c0c3e555c0e4bed01fe6b0d99a412bce777b5af4ce913e; \
             OSV_SHA=8ef2f8645e489d8801cfa658c6e7baca2a51e8972170a09e80bedd4ccb768494 ;; \
      arm64) BL=arm64; BL_SHA=62a63199f9f61a6b5e5a6f58f048493db20fbc8c770014f4d903a4d97886e1bf; \
             OSV_SHA=ec0fa80a543d7d932b9dbc2e8dab5ccf683a10ca236dde51070509bb04a43f63 ;; \
      *) echo "Chưa hỗ trợ kiến trúc $TARGETARCH"; exit 1 ;; \
    esac; \
    get() { curl -fsSL --retry 5 --retry-all-errors --connect-timeout 30 -o "$1" "$2"; echo "$3  $1" | sha256sum -c -; }; \
    get /tmp/betterleaks.tar.gz "https://github.com/betterleaks/betterleaks/releases/download/v1.10.1/betterleaks_1.10.1_linux_$BL.tar.gz" "$BL_SHA"; \
    tar -xzf /tmp/betterleaks.tar.gz -C /usr/local/bin betterleaks; rm /tmp/betterleaks.tar.gz; \
    get /usr/local/bin/osv-scanner "https://github.com/google/osv-scanner/releases/download/v2.8.0/osv-scanner_linux_$TARGETARCH" "$OSV_SHA"; \
    chmod 0755 /usr/local/bin/betterleaks /usr/local/bin/osv-scanner
RUN python3 -m venv /opt/semgrep \
 && /opt/semgrep/bin/pip install --no-cache-dir --retries 5 --timeout 60 semgrep==1.190.0 \
 && ln -s /opt/semgrep/bin/semgrep /opt/semgrep/bin/pysemgrep /usr/local/bin/
ARG CLAUDE_CODE=2.1.358
ARG CODEX=0.180.0
RUN npm install -g --fetch-retries=5 "@anthropic-ai/claude-code@${CLAUDE_CODE}" "@openai/codex@${CODEX}"
# Token GitHub chỉ sống trong biến môi trường của phiên, không ghi xuống đĩa.
RUN git config --system credential.https://github.com.helper \
      '!f() { test "$1" = get && echo username=x-access-token && echo "password=$GH_TOKEN"; }; f' \
 && git config --system user.name "xuong-agent" \
 && git config --system user.email "xuong-agent@users.noreply.github.com"
# Volume mới lấy quyền sở hữu từ các thư mục này.
RUN mkdir -p /workspace /home/pwuser/.claude /home/pwuser/.codex \
 && chown -R pwuser:pwuser /workspace /home/pwuser
USER pwuser
WORKDIR /workspace
