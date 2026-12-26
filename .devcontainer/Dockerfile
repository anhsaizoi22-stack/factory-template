# Máy quét được biên dịch ở tầng riêng; ảnh cuối không cần Go.
FROM golang:1.27-bookworm AS tools
RUN CGO_ENABLED=0 go install github.com/betterleaks/betterleaks@v1.10.1 \
 && CGO_ENABLED=0 go install github.com/google/osv-scanner/v2/cmd/osv-scanner@v2.8.0

# Ảnh này có sẵn Node và đúng bản Chromium mà Playwright cần.
FROM mcr.microsoft.com/playwright:v1.66.0-noble
RUN apt-get update \
 && apt-get install -y --no-install-recommends git gh ripgrep python3-venv \
 && rm -rf /var/lib/apt/lists/*
COPY --from=tools /go/bin/ /usr/local/bin/
RUN python3 -m venv /opt/semgrep \
 && /opt/semgrep/bin/pip install --no-cache-dir semgrep==1.190.0 \
 && ln -s /opt/semgrep/bin/semgrep /opt/semgrep/bin/pysemgrep /usr/local/bin/
ARG CLAUDE_CODE=2.1.358
ARG CODEX=0.180.0
RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE}" "@openai/codex@${CODEX}"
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
