// Single place for release facts. While `published` is false the site offers no download.
// When a release has files: set `published`, `version`, and url + size for each platform that has a file.
window.RELEASE = {
  published: false,
  version: "",
  windows: { url: "", size: "", requires: "" },
  mac: { url: "", size: "", requires: "" },
  linux: { url: "", size: "", requires: "" },
  android: { url: "", size: "", requires: "" }
};
