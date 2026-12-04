const fs = require("fs");
const pagePath = "app/page.tsx";
let page = fs.readFileSync(pagePath, "utf8");

// 1. Ensure imports exist
if (!page.includes("OnboardingProfileModal")) {
  const importRegex = /^import \{ WelcomeOverlay \} from "@\/components\/WelcomeOverlay";/m;
  if (!importRegex.test(page)) {
    throw new Error("Could not find WelcomeOverlay import in app/page.tsx");
  }
  page = page.replace(
    importRegex,
    `import { WelcomeOverlay } from "@/components/WelcomeOverlay";
import OnboardingProfileModal from "@/components/OnboardingProfileModal";
import { StudyProfile, loadStudyProfile } from "@/lib/studyTelemetry";`
  );
}

// 2. Ensure state & standalone hydration-safe useEffect exist
if (!page.includes("const [studyProfile, setStudyProfile]")) {
  const tauriStateRegex = /^([ \t]*)const \[isTauriDesktop, setIsTauriDesktop\] = useState\(false\);/m;
  const match = page.match(tauriStateRegex);
  if (!match) {
    throw new Error("Could not find isTauriDesktop state in app/page.tsx");
  }
  const indent = match[1];
  page = page.replace(
    tauriStateRegex,
    `${indent}const [isTauriDesktop, setIsTauriDesktop] = useState(false);
${indent}const [studyProfile, setStudyProfile] = useState<StudyProfile | null>(null);
${indent}const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
${indent}const [onboardingMode, setOnboardingMode] = useState<"onboarding" | "recalibrate">("onboarding");

${indent}useEffect(() => {
${indent}  const loadedProfile = loadStudyProfile();
${indent}  if (loadedProfile) {
${indent}    setStudyProfile(loadedProfile);
${indent}  } else {
${indent}    setOnboardingMode("onboarding");
${indent}    setIsOnboardingOpen(true);
${indent}  }
${indent}}, []);`
  );
} else if (!page.includes("const loadedProfile = loadStudyProfile()")) {
  const modeStateRegex = /^([ \t]*)const \[onboardingMode, setOnboardingMode\] = useState<"onboarding" \| "recalibrate">\("onboarding"\);/m;
  const match = page.match(modeStateRegex);
  if (!match) {
    throw new Error("Could not find onboardingMode state in app/page.tsx");
  }
  const indent = match[1];
  page = page.replace(
    modeStateRegex,
    `${match[0]}

${indent}useEffect(() => {
${indent}  const loadedProfile = loadStudyProfile();
${indent}  if (loadedProfile) {
${indent}    setStudyProfile(loadedProfile);
${indent}  } else {
${indent}    setOnboardingMode("onboarding");
${indent}    setIsOnboardingOpen(true);
${indent}  }
${indent}}, []);`
  );
}

// 3. Ensure OnboardingProfileModal is rendered in JSX
if (!page.includes("<OnboardingProfileModal")) {
  const searchModalRegex = /^([ \t]*)\{isSearchOpen && \(/m;
  const match = page.match(searchModalRegex);
  if (!match) {
    throw new Error("Could not find {isSearchOpen && ( in app/page.tsx");
  }
  const indent = match[1];
  page = page.replace(
    searchModalRegex,
    `${indent}{isOnboardingOpen && (
${indent}  <OnboardingProfileModal
${indent}    mode={onboardingMode}
${indent}    initialProfile={studyProfile}
${indent}    onComplete={(profile) => {
${indent}      setStudyProfile(profile);
${indent}      setIsOnboardingOpen(false);
${indent}    }}
${indent}    onClose={onboardingMode === "recalibrate" ? () => setIsOnboardingOpen(false) : undefined}
${indent}  />
${indent})}

${match[0]}`
  );
}

// Final strict assertions
if (!page.includes("loadStudyProfile()") || !page.includes("<OnboardingProfileModal")) {
  throw new Error("Verification failed: profile loader or modal missing.");
}

fs.writeFileSync(pagePath, page, "utf8");
console.log("Verified: OnboardingProfileModal & loadStudyProfile wired into app/page.tsx");
