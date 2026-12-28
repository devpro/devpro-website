# Backlog

This file lists the pending work and improvement ideas for the devpro.fr website.

## Learning paths

The paths in `src/_data/paths.yaml` guide visitors through the blog posts of one topic.

Task                                                     | Notes
---------------------------------------------------------|---------------------------------------------------------------
Add talks and news to the paths                          | A path only lists blog posts
Add a "Start here" section on the home page              | The home layout already has a two-column grid to extend
Add paths for .NET, GitOps & DevOps, and static websites | Each one needs at least two posts that follow each other
Add a path about microVMs                                | The Firecracker and Node.js entropy posts wait for a third one

## Technical improvements

Task                                                              | Notes
------------------------------------------------------------------|------------------------------------------------------------------------
Remove the dead `markdownParser` setup in `eleventy.config.js`    | `setLibrary` is commented out, only `contentPlugin` receives the parser
Align the `license` field in `package.json` with the LICENSE file | package.json says ISC while the LICENSE file is CC BY-NC-ND 4.0
Fill in the `author` and `keywords` fields in `package.json`      | Currently empty
Add a link checker to CI                                          | External news links rot quickly
Add an HTML validator or accessibility check to CI                | For example pa11y or html-validate on the `_site` output
