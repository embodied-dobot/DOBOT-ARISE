# Contributing to DOBOT ARISE

Thanks for contributing. This document defines the workflow, coding standards and
review rules for this repository.

---

## 1. Branching

| Branch | Purpose |
| --- | --- |
| `main` | Always releasable. Protected. |
| `feat/<name>` | New functionality |
| `fix/<name>` | Bug fixes |
| `docs/<name>` | Documentation only |
| `refactor/<name>` | Internal restructuring, no behaviour change |

Always branch from an up-to-date `main`:

```bash
git switch main
git pull --ff-only
git switch -c feat/my-feature
```

---

## 2. Commit messages

Follow the `type(scope): subject` convention:

```
feat(control): add cartesian impedance mode
fix(data): handle missing timestamp column in hdf5 reader
docs(readme): clarify installation steps
refactor(sim): split scene builder into modules
test(eval): cover empty dataset edge case
chore(ci): bump pre-commit hooks
```

Rules:

* Subject in imperative mood, lower-case, no trailing period, <= 72 characters.
* One logical change per commit.
* Reference issues in the body: `Closes #123`.

---

## 3. Code style

### Python

* Formatted by `black` (line length **120**), imports sorted by `isort` (`black` profile).
* Linted by `flake8` (config: [`.flake8`](.flake8)).
* Type hints encouraged for public functions and dataclasses.
* Docstrings follow the Google convention.

### C / C++

* Formatted by `clang-format` (2-space indent).
* Prefer `snake_case` for functions/variables, `PascalCase` for types.
* RAII over manual memory management; no bare `new`/`delete`.

### Everything

* UTF-8, LF line endings, trailing newline at EOF (enforced by `.editorconfig`).
* No secrets, credentials or private hosts in code or configs.

---

## 4. Local checks before pushing

```bash
pre-commit install            # once per clone
pre-commit run --all-files    # format + lint
pytest -q                     # unit tests
```

CI runs the same checks; a red pipeline blocks merge.

---

## 5. Large files

Do **not** commit weights, datasets or videos directly. The repository routes them
through Git LFS via [`.gitattributes`](.gitattributes). If you need to add a new
binary format, extend that file first.

```bash
git lfs install
git lfs track "*.yourfmt"
```

---

## 6. Pull requests

1. Fill in the PR template (summary, motivation, test evidence, risk).
2. Keep PRs small and reviewable; split unrelated changes.
3. At least **one** approving review is required before merge.
4. Squash-merge into `main`; the squashed subject follows the commit convention.
5. Link the issue the PR resolves.

---

## 7. Reporting bugs

Use the issue template. Include:

* Reproduction steps and expected vs actual behaviour
* Environment (OS, Python, CUDA, robot model, commit SHA)
* Logs or stack traces (redact tokens and internal hostnames)

---

## 8. Questions

Open a discussion or contact the maintainers at embodied@dobot-robots.com.
