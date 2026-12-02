# Contributing to DOBOT ARISE

Open a GitHub issue with the affected task, the ARISE and RLinf commits, and the steps needed to reproduce a bug. Include the platform and a short log when relevant.

For a change, branch from `main` and open a focused pull request. Explain what changed, why, and how you verified it. If the change depends on an RLinf implementation update, include the new submodule revision and explain the dependency.

Use the CPU configuration check in the [quick start](README.md#start) for recipe changes. CI composes the three example configurations against the pinned RLinf revision and checks local project-page assets. For a change to the project page, also preview `docs/` in a browser.

Keep training outputs, datasets, model weights, credentials, and private host paths out of the repository.
