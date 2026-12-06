cask "uni-planner" do
  version "1.0.0"
  sha256 "271d17d8b36c1008f28ef78e741620b1ad9afd4dfc09c4f425f9d6a83499c3c5"

  url "https://github.com/ninonedev/University-Planner/releases/download/v#{version}/Uni-Planner-macOS.tar.gz"
  name "Uni Planner"
  desc "Local-first academic workspace, timetable, and PDF reader for university students"
  homepage "https://github.com/ninonedev/University-Planner"

  app "Uni Planner.app"

  postflight_steps do
    system_command "/usr/bin/xattr",
                   args: ["-cr", "#{config.appdir}/Uni Planner.app"],
                   sudo: false
  end

  zap trash: [
    "~/Library/Application Support/dev.ninone.uniplanner",
    "~/Library/Caches/dev.ninone.uniplanner",
    "~/Library/WebKit/dev.ninone.uniplanner",
  ]
end
