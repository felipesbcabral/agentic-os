"""Validate skills against the Agent Skills specification (agentskills.io/specification).

Usage:
  python validate-skills.py <dir> [<dir> ...]   # root with many skills OR a single skill folder
  options: --errors (ERRO only), --quiet (summary only),
           --strict (+ description without "when to use", allowed-tools as list)

ERRO  = violates the spec (a client may refuse the skill).
AVISO = outside the recommendation (body > 500 lines, ~5000 tokens, broken link, unknown field).
Exit 1 if any ERRO. Stdlib only: uses PyYAML when installed, else a minimal frontmatter parser.
"""
import os
import re
import sys

try:
    import yaml
except ImportError:
    yaml = None

SPEC_FIELDS = {"name", "description", "license", "compatibility", "metadata", "allowed-tools"}
# Claude Code extensions: valid there, ignored by other clients
CLAUDE_CODE_FIELDS = {
    "argument-hint", "disable-model-invocation", "user-invocable", "model",
    "agent", "context", "hooks", "allowed_tools",
}
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
FM_RE = re.compile(r"^﻿?---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(\r?\n|$)", re.S)
LINK_RE = re.compile(r"\]\(([^)\s#]+)(?:#[^)]*)?\)")
SKIP_DIRS = {"synced", "learned"}
STRICT = "--strict" in sys.argv


class FrontmatterError(Exception):
    pass


def _unquote(value):
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        inner = value[1:-1]
        if value[0] == '"':
            inner = inner.replace('\\"', '"').replace("\\\\", "\\")
        else:
            inner = inner.replace("''", "'")
        return inner
    if value[:1] in "\"'":
        raise FrontmatterError("aspas nao fechadas")
    return value


def parse_minimal(text):
    """Minimal YAML subset: top-level `key: value`, block scalars (| >), one-level nested maps."""
    meta = {}
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip() or line.lstrip().startswith("#"):
            i += 1
            continue
        if line[0] in " \t":
            raise FrontmatterError("indentacao inesperada: " + line.strip())
        m = re.match(r"^([A-Za-z0-9_-]+)\s*:\s*(.*)$", line)
        if not m:
            raise FrontmatterError("linha invalida: " + line.strip())
        key, rest = m.group(1), m.group(2).strip()
        i += 1
        block = []
        while i < len(lines) and (not lines[i].strip() or lines[i][0] in " \t"):
            block.append(lines[i])
            i += 1
        if rest in ("|", ">", "|-", ">-", "|+", ">+"):
            body = [b.strip() for b in block]
            sep = "\n" if rest.startswith("|") else " "
            meta[key] = sep.join(body).strip()
        elif rest == "" and block:
            nested = {}
            for b in block:
                if not b.strip():
                    continue
                nm = re.match(r"^\s+([A-Za-z0-9_-]+)\s*:\s*(.*)$", b)
                if nm:
                    nested[nm.group(1)] = _unquote(nm.group(2)) if nm.group(2).strip() else ""
                elif b.strip().startswith("- "):
                    if not isinstance(meta.get(key), list):
                        meta[key] = []
                    meta[key].append(_unquote(b.strip()[2:]))
                else:
                    raise FrontmatterError("bloco invalido em " + key)
            if nested:
                meta[key] = nested
        else:
            if rest.startswith("[") and rest.endswith("]"):
                meta[key] = [_unquote(x) for x in rest[1:-1].split(",") if x.strip()]
            else:
                meta[key] = _unquote(rest)
    return meta


def load_meta(raw):
    if yaml is not None:
        try:
            return yaml.safe_load(raw) or {}
        except yaml.YAMLError as e:
            raise FrontmatterError(str(e).splitlines()[0])
    return parse_minimal(raw)


def check_skill(path):
    """Return (errors, warnings, description_length)."""
    errs, warns = [], []
    d = os.path.basename(os.path.normpath(path))
    p = os.path.join(path, "SKILL.md")
    try:
        with open(p, encoding="utf-8") as fh:
            text = fh.read()
    except UnicodeDecodeError:
        return ["SKILL.md nao e UTF-8"], [], 0
    m = FM_RE.match(text)
    if not m:
        return ["sem frontmatter YAML (--- ... ---) no inicio"], [], 0
    try:
        meta = load_meta(m.group(1))
    except FrontmatterError as e:
        return ["frontmatter YAML invalido: " + str(e)], [], 0
    if not isinstance(meta, dict):
        return ["frontmatter nao e um mapa"], [], 0

    name = meta.get("name")
    if not isinstance(name, str) or not name:
        errs.append("name ausente")
    else:
        if len(name) > 64:
            errs.append("name > 64 chars")
        if not NAME_RE.match(name):
            errs.append("name '%s' fora de [a-z0-9-] (sem hifen nas pontas nem '--')" % name)
        if name != d:
            errs.append("name '%s' != pasta '%s'" % (name, d))

    desc = meta.get("description")
    dlen = 0
    if not isinstance(desc, str) or not desc.strip():
        errs.append("description ausente ou vazia")
    else:
        dlen = len(desc)
        if dlen > 1024:
            errs.append("description com %d chars (max 1024)" % dlen)
        if STRICT and not re.search(r"\b(use|usar|quando|when|trigger|acion|rode|chame|invoque)", desc, re.I):
            warns.append("description nao diz QUANDO usar (spec: o que faz + quando usar)")

    comp = meta.get("compatibility")
    if comp is not None and (not isinstance(comp, str) or not 1 <= len(comp) <= 500):
        errs.append("compatibility deve ser string de 1-500 chars")
    md = meta.get("metadata")
    if md is not None:
        if not isinstance(md, dict):
            errs.append("metadata deve ser mapa string->string")
        else:
            bad = [k for k, v in md.items() if not isinstance(v, str)]
            if bad:
                warns.append("metadata com valor nao-string (use aspas): " + ", ".join(map(str, bad)))
    at = meta.get("allowed-tools")
    if STRICT and at is not None and not isinstance(at, str):
        warns.append("allowed-tools em lista (spec: string separada por espaco)")

    unknown = [k for k in meta if k not in SPEC_FIELDS and k not in CLAUDE_CODE_FIELDS]
    if unknown:
        hint = " (version/author vao em metadata)" if {"version", "author"} & set(unknown) else ""
        warns.append("campo fora da spec: " + ", ".join(unknown) + hint)

    body = text[m.end():]
    lines = body.count("\n")
    if lines > 500:
        warns.append("corpo com %d linhas (recomendado <= 500; mova detalhe para references/)" % lines)
    elif len(body) // 4 > 5000:
        warns.append("corpo com ~%d tokens (recomendado < 5000)" % (len(body) // 4))

    prose = re.sub(r"```.*?```", "", body, flags=re.S)  # code blocks do not count as links
    for target in LINK_RE.findall(prose):
        if re.match(r"^[a-z]+:", target) or target.startswith(("/", "~", "$")) \
                or re.search(r"[<>{}*]", target):
            continue
        if not os.path.exists(os.path.join(path, target)):
            warns.append("link quebrado: " + target)
    return errs, warns, dlen


def iter_skills(root):
    root = os.path.expanduser(root)
    if os.path.isfile(os.path.join(root, "SKILL.md")):
        yield root
        return
    for d in sorted(os.listdir(root)):
        full = os.path.join(root, d)
        if not os.path.isdir(full) or d in SKIP_DIRS or d.startswith((".", "_")):
            continue
        if os.path.isfile(os.path.join(full, "SKILL.md")):
            yield full
        else:
            print("AVISO %-34s pasta sem SKILL.md (nao e skill)" % d)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        print("uso: python validate-skills.py <pasta-de-skills-ou-skill> [<pasta> ...] "
              "[--errors] [--quiet] [--strict]")
        sys.exit(2)
    only_errors = "--errors" in sys.argv
    quiet = "--quiet" in sys.argv
    total_err = 0
    for root in args:
        if not os.path.isdir(os.path.expanduser(root)):
            print("ERRO  pasta nao encontrada: " + root)
            total_err += 1
            continue
        n = ne = nw = dsum = 0
        for sk in iter_skills(root):
            n += 1
            errs, warns, dlen = check_skill(sk)
            dsum += dlen
            ne += bool(errs)
            nw += bool(warns)
            if quiet:
                continue
            nm = os.path.basename(sk)
            for e in errs:
                print("ERRO  %-34s %s" % (nm, e))
            if not only_errors:
                for w in warns:
                    print("AVISO %-34s %s" % (nm, w))
        total_err += ne
        print("== %s: %d skills, %d com erro, %d com aviso, descriptions %d chars (~%d tokens na descoberta)"
              % (root, n, ne, nw, dsum, dsum // 4))
    sys.exit(1 if total_err else 0)


if __name__ == "__main__":
    main()
