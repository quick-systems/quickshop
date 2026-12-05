export const GITHUB_API = "https://api.github.com";
export const GITHUB_WEB = "https://github.com";

const REPO_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const SHA = /^[0-9a-f]{40}$/;
const BRANCH = /^[A-Za-z0-9._/-]{1,200}$/;
const TIMEOUT_MS = 15000;

export class GithubError extends Error {
  constructor(message, { status = 0, code = "upstream", retryAfter = 0 } = {}) {
    super(message);
    this.name = "GithubError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function validRepoName(value) {
  return typeof value === "string" && REPO_NAME.test(value) && !value.includes("..");
}

function repoPath(fullName) {
  if (!validRepoName(fullName)) throw new GithubError("Invalid repository name", { code: "invalid" });
  const [owner, repo] = fullName.split("/");
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

function branchPath(branch) {
  if (typeof branch !== "string" || !BRANCH.test(branch) || branch.includes("..")) {
    throw new GithubError("Invalid branch name", { code: "invalid" });
  }
  return branch.split("/").map(encodeURIComponent).join("/");
}

function retryAfterOf(res) {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return Math.min(Math.ceil(header), 3600);
  const reset = Number(res.headers.get("x-ratelimit-reset"));
  if (Number.isFinite(reset) && reset > 0) return Math.max(1, Math.min(3600, Math.ceil(reset - Date.now() / 1000)));
  return 60;
}

function cleanMessage(value) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200) : "";
}

async function errorFor(res) {
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const detail = cleanMessage(body?.message);
  const status = res.status;
  const limited =
    status === 429 ||
    (status === 403 && (res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after") || /rate limit/i.test(detail)));
  if (limited) return new GithubError("GitHub rate limit reached", { status, code: "rate_limited", retryAfter: retryAfterOf(res) });
  if (status === 401) return new GithubError("GitHub rejected the access token", { status, code: "unauthorized" });
  if (status === 403) return new GithubError(`GitHub refused the request${detail ? `: ${detail}` : ""}`, { status, code: "forbidden" });
  if (status === 404) return new GithubError(`GitHub could not find the resource${detail ? `: ${detail}` : ""}`, { status, code: "not_found" });
  if (status === 409) return new GithubError(`GitHub reported a conflict${detail ? `: ${detail}` : ""}`, { status, code: "conflict" });
  if (status === 422) return new GithubError(`GitHub rejected the request${detail ? `: ${detail}` : ""}`, { status, code: "invalid" });
  return new GithubError(`GitHub returned ${status}${detail ? `: ${detail}` : ""}`, { status, code: "upstream" });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createGithub({ token = null, apiBase = GITHUB_API, webBase = GITHUB_WEB, fetchImpl, sleep = wait } = {}) {
  const doFetch = fetchImpl ?? ((...args) => fetch(...args));

  async function send(url, { method = "GET", headers = {}, body } = {}) {
    let res;
    try {
      res = await doFetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new GithubError("GitHub could not be reached", { code: "network" });
    }
    return res;
  }

  function apiHeaders(extra = {}) {
    const headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "quickshop-themes",
      ...extra,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  async function api(method, path, body) {
    const res = await send(`${apiBase}${path}`, {
      method,
      headers: apiHeaders(body === undefined ? {} : { "Content-Type": "application/json" }),
      body,
    });
    if (!res.ok) throw await errorFor(res);
    if (res.status === 204) return { data: null, headers: res.headers };
    let data = null;
    try {
      data = await res.json();
    } catch {
      throw new GithubError("GitHub returned an unreadable response", { status: res.status, code: "upstream" });
    }
    return { data, headers: res.headers };
  }

  return {
    async exchangeCode({ clientId, clientSecret, code, redirectUri }) {
      const res = await send(`${webBase}/login/oauth/access_token`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "quickshop-themes" },
        body: { client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri },
      });
      if (!res.ok) throw await errorFor(res);
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!data || typeof data.access_token !== "string" || !data.access_token) {
        const reason = cleanMessage(data?.error) || "no_token";
        throw new GithubError(`GitHub did not issue a token (${reason})`, { status: res.status, code: "oauth" });
      }
      return {
        accessToken: data.access_token,
        scopes: typeof data.scope === "string" ? data.scope : "",
        tokenType: typeof data.token_type === "string" ? data.token_type : "bearer",
      };
    },

    async getUser() {
      const { data, headers } = await api("GET", "/user");
      if (!data || (typeof data.id !== "number" && typeof data.id !== "string") || typeof data.login !== "string") {
        throw new GithubError("GitHub returned an unexpected user", { code: "upstream" });
      }
      return { id: String(data.id), login: data.login, scopes: headers.get("x-oauth-scopes") ?? null };
    },

    async revokeGrant({ clientId, clientSecret, accessToken }) {
      const basic = Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString("base64");
      const res = await send(`${apiBase}/applications/${encodeURIComponent(clientId)}/grant`, {
        method: "DELETE",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "quickshop-themes",
          "Content-Type": "application/json",
          Authorization: `Basic ${basic}`,
        },
        body: { access_token: accessToken },
      });
      if (res.status === 204 || res.status === 404 || res.status === 422) return true;
      throw await errorFor(res);
    },

    async getRepo(fullName) {
      return (await api("GET", repoPath(fullName))).data;
    },

    async getBranchSha(fullName, branch) {
      const { data } = await api("GET", `${repoPath(fullName)}/git/ref/heads/${branchPath(branch)}`);
      const sha = data?.object?.sha;
      if (!SHA.test(String(sha))) throw new GithubError("GitHub returned no branch sha", { code: "upstream" });
      return sha;
    },

    async getCommitTree(fullName, sha) {
      if (!SHA.test(String(sha))) throw new GithubError("Invalid commit sha", { code: "invalid" });
      const { data } = await api("GET", `${repoPath(fullName)}/git/commits/${sha}`);
      const tree = data?.tree?.sha;
      if (!SHA.test(String(tree))) throw new GithubError("GitHub returned no tree sha", { code: "upstream" });
      return tree;
    },

    async createFork(upstream) {
      return (await api("POST", `${repoPath(upstream)}/forks`, { default_branch_only: true })).data;
    },

    async waitForBranch(fullName, branch, { attempts = 6, delayMs = 2000 } = {}) {
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          return await this.getBranchSha(fullName, branch);
        } catch (error) {
          if (error.code !== "not_found" && error.code !== "conflict") throw error;
          if (attempt === attempts) break;
          await sleep(delayMs * attempt);
        }
      }
      throw new GithubError("The fork is not ready yet. Try again in a minute.", { code: "fork_pending" });
    },

    async createTree(fullName, baseTree, files) {
      const tree = Object.entries(files).map(([path, content]) => ({ path, mode: "100644", type: "blob", content }));
      const { data } = await api("POST", `${repoPath(fullName)}/git/trees`, { base_tree: baseTree, tree });
      if (!SHA.test(String(data?.sha))) throw new GithubError("GitHub returned no tree sha", { code: "upstream" });
      return data.sha;
    },

    async createCommit(fullName, { message, tree, parents }) {
      const { data } = await api("POST", `${repoPath(fullName)}/git/commits`, { message, tree, parents });
      if (!SHA.test(String(data?.sha))) throw new GithubError("GitHub returned no commit sha", { code: "upstream" });
      return data.sha;
    },

    async createBranch(fullName, branch, sha) {
      branchPath(branch);
      await api("POST", `${repoPath(fullName)}/git/refs`, { ref: `refs/heads/${branch}`, sha });
      return branch;
    },

    async createPull(upstream, { title, head, base, body }) {
      const { data } = await api("POST", `${repoPath(upstream)}/pulls`, { title, head, base, body, maintainer_can_modify: true });
      return data;
    },

    async getPull(upstream, number) {
      if (!Number.isInteger(number) || number < 1) throw new GithubError("Invalid pull request number", { code: "invalid" });
      return (await api("GET", `${repoPath(upstream)}/pulls/${number}`)).data;
    },
  };
}
