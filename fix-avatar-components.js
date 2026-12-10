const fs = require("fs");

const safeAvatarHelper = `function SafeAvatarImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [safeSrc, setSafeSrc] = React.useState<string>("");

  React.useEffect(() => {
    let revokedUrl: string | null = null;
    const trimmed = (src || "").trim();
    const match = /^data:image\\/(png|jpeg|jpg|webp|gif);base64,([a-zA-Z0-9+/=]+)$/i.exec(trimmed);
    if (match) {
      try {
        const mime = match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase();
        const binary = atob(match[2]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: \`image/\${mime}\` });
        revokedUrl = URL.createObjectURL(blob);
        setSafeSrc(revokedUrl);
      } catch {
        setSafeSrc("");
      }
    } else if (/^https:\\/\\/[a-zA-Z0-9.-]+\\/[a-zA-Z0-9/._-]*$/.test(trimmed)) {
      setSafeSrc(trimmed);
    } else {
      setSafeSrc("");
    }
    return () => {
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [src]);

  if (!safeSrc) return null;
  return <img src={safeSrc} alt={alt} className={className} />;
}
`;

for (const file of ["components/ProfileCalibrationPanel.tsx", "components/OnboardingProfileModal.tsx"]) {
  let s = fs.readFileSync(file, "utf8");
  const before = s;

  s = s.replace(
    /(\{avatarDataUrl\s*\?\s*\()\s*<img[\s\S]*?\/>(\s*\)\s*:\s*\()/,
    `$1\n            <SafeAvatarImage src={avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />$2`
  );

  if (s === before) {
    throw new Error(`Could not replace avatarDataUrl img in ${file}`);
  }

  s = s.trimEnd() + "\n\n" + safeAvatarHelper;
  fs.writeFileSync(file, s);
}
console.log("Avatar components patched cleanly.");
