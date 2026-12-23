# GitHub Pages deploy job

Only for projects published on GitHub Pages (decision 0008). `/start-project` appends this job to `.github/workflows/check.yml` and adjusts `path` to the folder that is published. In the repository settings, Pages → Source must be "GitHub Actions".

```yaml
  # Publishes only after a green check and only from main (decision 0008).
  deploy:
    needs: check
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    concurrency:
      group: pages
      cancel-in-progress: false
    steps:
      - uses: actions/checkout@v4
      - uses: actions/upload-pages-artifact@v3
        with:
          path: app
      - id: deployment
        uses: actions/deploy-pages@v4
```

A site served under `/<repo>/` needs relative URLs; record that as a rule in `CLAUDE.md`.
