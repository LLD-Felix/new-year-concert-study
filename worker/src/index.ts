interface Env {
  GITHUB_TOKEN: string;
  GITHUB_REPO: string;
  ALLOWED_ORIGINS: string;
  MEMBER_1_CODE: string;
  MEMBER_2_CODE: string;
  MEMBER_3_CODE: string;
  MEMBER_1_LABEL?: string;
  MEMBER_2_LABEL?: string;
  MEMBER_3_LABEL?: string;
}

interface Member {
  slot: string;
  label: string;
  code: string;
}

interface ProgressPayload {
  version: 1;
  slot: string;
  updatedAt: number;
  chapters: Record<string, unknown>;
  freePaper: unknown;
  wrongBook: Record<string, unknown>;
  favorites: Record<string, unknown>;
  settings: {
    theme: string;
    fontScale: string;
  };
}

interface GitHubContent {
  content?: string;
  encoding?: string;
  sha?: string;
  message?: string;
}

const API_VERSION = "2022-11-28";
const MAX_BODY_BYTES = 1_000_000;
const FILE_PATH = "progress.json";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin") ?? "";
    const headers = responseHeaders(origin, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    if (request.method === "GET" && path === "/api/health") {
      return json({ ok: true, service: "new-year-study-sync" }, 200, headers);
    }

    if (request.method !== "POST") {
      return json({ error: "请求方法不支持" }, 405, headers);
    }

    if (path !== "/api/session" && path !== "/api/sync") {
      return json({ error: "接口不存在" }, 404, headers);
    }

    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_BODY_BYTES) {
      return json({ error: "提交的数据过大" }, 413, headers);
    }

    let body: Record<string, unknown>;
    try {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
        return json({ error: "提交的数据过大" }, 413, headers);
      }
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return json({ error: "请求内容不是有效的 JSON" }, 400, headers);
    }

    const code = typeof body.code === "string" ? body.code.trim() : "";
    const member = await findMember(code, env);
    if (!member) {
      return json({ error: "访问码不正确，请检查后重试" }, 401, headers);
    }

    try {
      if (path === "/api/session") {
        const remote = await readProgress(env, member.slot);
        return json(
          {
            ok: true,
            slot: member.slot,
            label: member.label,
            progress: remote.progress,
            sha: remote.sha,
            updatedAt: remote.updatedAt
          },
          200,
          headers
        );
      }

      const progress = body.progress as ProgressPayload | undefined;
      const baseSha =
        typeof body.baseSha === "string" && body.baseSha ? body.baseSha : null;
      if (!validProgress(progress, member.slot)) {
        return json({ error: "进度数据格式不正确" }, 400, headers);
      }

      await ensureBranch(env, member.slot);
      const remote = await readProgress(env, member.slot);
      if (remote.sha !== baseSha) {
        return json(
          {
            error: "云端已有其他设备写入的新进度",
            progress: remote.progress,
            sha: remote.sha
          },
          409,
          headers
        );
      }

      if (remote.progress && remote.progress.updatedAt === progress.updatedAt) {
        return json(
          {
            ok: true,
            sha: remote.sha,
            updatedAt: new Date(remote.progress.updatedAt).toISOString()
          },
          200,
          headers
        );
      }

      const written = await writeProgress(env, member.slot, progress, remote.sha);
      return json(
        {
          ok: true,
          sha: written.sha,
          updatedAt: new Date(progress.updatedAt).toISOString()
        },
        200,
        headers
      );
    } catch (reason) {
      console.error(
        "sync-error",
        reason instanceof Error ? reason.message : "unknown"
      );
      return json(
        { error: "云端存档暂时不可用，请稍后重试" },
        502,
        headers
      );
    }
  }
};

function corsOrigin(origin: string, env: Env): string | null {
  if (!origin) return null;
  const allowed = env.ALLOWED_ORIGINS.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (!allowed.length) return origin;
  return allowed.includes(origin) ? origin : null;
}

function responseHeaders(origin: string, env: Env): Headers {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  });
  const allowed = corsOrigin(origin, env);
  if (allowed) {
    headers.set("access-control-allow-origin", allowed);
    headers.set("vary", "Origin");
    headers.set(
      "access-control-allow-headers",
      "content-type, accept"
    );
    headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  }
  return headers;
}

function json(
  payload: unknown,
  status: number,
  headers: Headers
): Response {
  return new Response(JSON.stringify(payload), { status, headers });
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  const max = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let index = 0; index < max; index += 1) {
    diff |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return diff === 0;
}

async function findMember(code: string, env: Env): Promise<Member | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const members: Member[] = [
    {
      slot: "backup-1",
      label: env.MEMBER_1_LABEL || "成员一",
      code: env.MEMBER_1_CODE || ""
    },
    {
      slot: "backup-2",
      label: env.MEMBER_2_LABEL || "成员二",
      code: env.MEMBER_2_CODE || ""
    },
    {
      slot: "backup-3",
      label: env.MEMBER_3_LABEL || "成员三",
      code: env.MEMBER_3_CODE || ""
    }
  ];
  for (const member of members) {
    if (
      member.code &&
      (await constantTimeEqual(normalized, member.code.trim().toUpperCase()))
    ) {
      return member;
    }
  }
  return null;
}

function validProgress(
  progress: ProgressPayload | undefined,
  slot: string
): progress is ProgressPayload {
  if (!progress || typeof progress !== "object") return false;
  if (progress.version !== 1 || progress.slot !== slot) return false;
  if (!Number.isFinite(progress.updatedAt)) return false;
  if (!progress.chapters || typeof progress.chapters !== "object") return false;
  if (!progress.wrongBook || typeof progress.wrongBook !== "object") return false;
  if (!progress.favorites || typeof progress.favorites !== "object") return false;
  if (!progress.settings || typeof progress.settings !== "object") return false;
  return true;
}

function githubHeaders(token: string): Headers {
  return new Headers({
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": API_VERSION,
    "User-Agent": "new-year-study-sync-worker"
  });
}

async function github(
  env: Env,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(`https://api.github.com/repos/${env.GITHUB_REPO}${path}`, {
    ...init,
    headers: {
      ...Object.fromEntries(githubHeaders(env.GITHUB_TOKEN).entries()),
      ...(init.headers ? Object.fromEntries(new Headers(init.headers).entries()) : {})
    }
  });
}

function encodeBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize)
    );
  }
  return btoa(binary);
}

function decodeBase64Utf8(value: string): string {
  const binary = atob(value.replace(/\n/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

async function readProgress(
  env: Env,
  branch: string
): Promise<{
  progress: ProgressPayload | null;
  sha: string | null;
  updatedAt: string | null;
}> {
  const response = await github(
    env,
    `/contents/${FILE_PATH}?ref=${encodeURIComponent(branch)}`
  );
  if (response.status === 404) {
    return { progress: null, sha: null, updatedAt: null };
  }
  if (!response.ok) {
    throw new Error(`GitHub read failed: ${response.status}`);
  }
  const payload = (await response.json()) as GitHubContent;
  if (!payload.content || payload.encoding !== "base64" || !payload.sha) {
    throw new Error("GitHub content payload invalid");
  }
  const text = decodeBase64Utf8(payload.content);
  const progress = JSON.parse(text) as ProgressPayload;
  return {
    progress,
    sha: payload.sha,
    updatedAt: new Date(progress.updatedAt).toISOString()
  };
}

async function ensureBranch(env: Env, branch: string): Promise<void> {
  const existing = await github(
    env,
    `/git/ref/heads/${encodeURIComponent(branch)}`
  );
  if (existing.ok) return;
  if (existing.status !== 404) {
    throw new Error(`GitHub branch lookup failed: ${existing.status}`);
  }

  const repoResponse = await github(env, "");
  if (!repoResponse.ok) {
    throw new Error(`GitHub repo lookup failed: ${repoResponse.status}`);
  }
  const repo = (await repoResponse.json()) as { default_branch?: string };
  const defaultBranch = repo.default_branch || "main";
  const refResponse = await github(
    env,
    `/git/ref/heads/${encodeURIComponent(defaultBranch)}`
  );
  if (!refResponse.ok) {
    throw new Error(`GitHub default ref failed: ${refResponse.status}`);
  }
  const ref = (await refResponse.json()) as {
    object?: { sha?: string };
  };
  if (!ref.object?.sha) throw new Error("Default branch SHA unavailable");

  const create = await github(env, "/git/refs", {
    method: "POST",
    body: JSON.stringify({
      ref: `refs/heads/${branch}`,
      sha: ref.object.sha
    })
  });
  if (!create.ok && create.status !== 422) {
    throw new Error(`GitHub branch creation failed: ${create.status}`);
  }
}

async function writeProgress(
  env: Env,
  branch: string,
  progress: ProgressPayload,
  sha: string | null
): Promise<{ sha: string }> {
  const payload: Record<string, unknown> = {
    message: `progress(${branch}): ${new Date(progress.updatedAt).toISOString()}`,
    content: encodeBase64Utf8(JSON.stringify(progress)),
    branch
  };
  if (sha) payload.sha = sha;

  const response = await github(env, `/contents/${FILE_PATH}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(`GitHub write failed: ${response.status} ${message.slice(0, 160)}`);
  }
  const result = (await response.json()) as {
    content?: { sha?: string };
  };
  if (!result.content?.sha) throw new Error("GitHub write response missing SHA");
  return { sha: result.content.sha };
}
