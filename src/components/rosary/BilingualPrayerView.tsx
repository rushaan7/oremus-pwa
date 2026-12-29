"use client";

import { useRef, useState } from "react";
import CueListenBar, {
  type CueAudioController,
} from "@/components/tts/CueListenBar";
import { HelpCircle, Play } from "lucide-react";
import { JumpToCurrent } from "@/components/ui/JumpToCurrent";
import { pickLatinText, type ResolvedPrayerEntry } from "@/lib/rosary/packs";
import type {
  BilingualTextInput,
  PrayerLine,
  StarterLitany,
  StarterPrayer,
} from "@/lib/rosary/schemas";
import { useSettingsStore } from "@/lib/store/settings";
import { cn } from "@/lib/utils/cn";
import { RubricText } from "@/components/ui/RubricText";

interface BilingualLineProps {
  line: PrayerLine;
  showLatinAccents: boolean;
  showChantMarkers: boolean;
  languageMode: "en" | "la" | "parallel"; activeLineIndex?: number | null;
}

function CueSuffix({
  line,
  showChantMarkers,
}: {
  line: PrayerLine;
  showChantMarkers: boolean;
}) {
  if (!showChantMarkers) return null;
  return (
    <>
      {line.flexCue ? (
        <span className="chant-cue ml-1" aria-hidden="true">
          †
        </span>
      ) : null}
      {line.chantPause ? (
        <span className="chant-cue ml-1" aria-hidden="true">
          *
        </span>
      ) : null}
    </>
  );
}

function SinglePrayerLine({
  line,
  showLatinAccents,
  showChantMarkers,
  languageMode,
}: BilingualLineProps) {
  if (languageMode === "parallel") {
    return (
      <div className="grid gap-3 border-b border-hairline/60 pb-3 last:border-b-0 last:pb-0 md:grid-cols-2 md:gap-6">
        <p lang="en" className="prayer-prose">
          {line.marker ? (
            <RubricText variant="marker">{line.marker}</RubricText>
          ) : null}
          {line.en}
          <CueSuffix line={line} showChantMarkers={showChantMarkers} />
        </p>
        <p lang="la" className="prayer-prose text-ink/90">
          {line.marker ? (
            <RubricText variant="marker">{line.marker}</RubricText>
          ) : null}
          {pickLatinText(line, showLatinAccents)}
          <CueSuffix line={line} showChantMarkers={showChantMarkers} />
        </p>
      </div>
    );
  }

  const isLatin = languageMode === "la";
  return (
    <p lang={isLatin ? "la" : "en"} className="prayer-prose">
      {line.marker ? (
        <RubricText variant="marker">{line.marker}</RubricText>
      ) : null}
      {isLatin ? pickLatinText(line, showLatinAccents) : line.en}
      <CueSuffix line={line} showChantMarkers={showChantMarkers} />
    </p>
  );
}

function renderBilingualText(
  text: BilingualTextInput,
  languageMode: "en" | "la" | "parallel",
  showLatinAccents: boolean,
) {
  if (languageMode === "la") {
    return <span lang="la">{pickLatinText(text, showLatinAccents)}</span>;
  }
  if (languageMode === "en") {
    return <span lang="en">{text.en}</span>;
  }
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span lang="en">{text.en}</span>
      <span lang="la" className="text-[0.92em] text-muted">
        {pickLatinText(text, showLatinAccents)}
      </span>
    </span>
  );
}

function PrayerView({
  prayer,
  languageMode,
  showLatinAccents,
  showChantMarkers,
}: {
  prayer: StarterPrayer;
  languageMode: "en" | "la" | "parallel"; activeLineIndex?: number | null;
  showLatinAccents: boolean;
  showChantMarkers: boolean;
}) {
  return (
    <div className="space-y-4">
      {prayer.rubric ? (
        <p className="text-sm">
          <RubricText>
            {renderBilingualText(prayer.rubric, languageMode, showLatinAccents)}
          </RubricText>
        </p>
      ) : null}

      <div className="space-y-2.5">
        {prayer.lines.map((line, index) => (
          <SinglePrayerLine
            key={`${prayer.id}-line-${index}`}
            line={line}
            showLatinAccents={showLatinAccents}
            showChantMarkers={showChantMarkers}
            languageMode={languageMode}
          />
        ))}
      </div>
    </div>
  );
}

function LitanyView({
  litany,
  languageMode,
  showLatinAccents,
  showChantMarkers,
}: {
  litany: StarterLitany;
  languageMode: "en" | "la" | "parallel"; activeLineIndex?: number | null;
  showLatinAccents: boolean;
  showChantMarkers: boolean;
}) {
  const [activePetition, setActivePetition] = useState(-1);
  const controllerRef = useRef<CueAudioController | null>(null);
  const petitionOffsets = litany.sections.map((_, i) =>
    litany.sections.slice(0, i).reduce((a, sec) => a + sec.petitions.length, 0),
  );
  return (
    <div className="space-y-6">
      <CueListenBar
        packIds={{ en: "rosary-extras-en", la: "rosary-extras-la" }}
        cuePrefix={() => `cue:litany:litany-of-loreto-`}
        mode="steps"
        title="Litany of Loreto"
        onActiveStep={setActivePetition}
        onControllerChange={(controller) => {
          controllerRef.current = controller;
        }}
      />
      {litany.rubric ? (
        <p className="text-sm">
          <RubricText>
            {renderBilingualText(litany.rubric, languageMode, showLatinAccents)}
          </RubricText>
        </p>
      ) : null}

      {litany.sections.map((section, sectionIdx) => (
        <div
          key={`${litany.id}-sec-${sectionIdx}`}
          className="space-y-3 border-t border-hairline/70 pt-4 first:border-t-0 first:pt-0"
        >
          {section.heading ? (
            <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-rubric">
              {renderBilingualText(section.heading, languageMode, showLatinAccents)}
            </h3>
          ) : null}

          <div className="space-y-2">
            {section.petitions.map((petition, idx) => {
              const globalIdx = petitionOffsets[sectionIdx]! + idx;
              return (
              <div
                key={`${litany.id}-sec-${sectionIdx}-p-${idx}`}
                data-active-line={globalIdx === activePetition || undefined}
                className={cn(
                  "reading-line relative border-b border-hairline/50 py-1.5 pl-8 last:border-b-0 last:pb-0",
                  globalIdx === activePetition && "bg-liturgical-soft/60",
                  languageMode === "parallel"
                    ? "grid gap-2 md:grid-cols-2 md:gap-6"
                    : "flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4",
                )}
              >
                <button
                  type="button"
                  aria-label={`Play petition ${globalIdx + 1}`}
                  onClick={() => void controllerRef.current?.playRow(globalIdx)}
                  className="line-play absolute left-0 top-1.5 inline-flex min-h-[44px] w-8 items-center justify-center rounded-full text-muted hover:text-ink"
                >
                  {globalIdx === activePetition ? (
                    <span className="audio-bars text-liturgical" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  ) : (
                    <Play
                      className="h-[13px] w-[13px]"
                      strokeWidth={2}
                      fill="currentColor"
                      aria-hidden="true"
                    />
                  )}
                </button>
                {languageMode === "parallel" ? (
                  <>
                    <p lang="en" className="prayer-prose">
                      <span>{petition.call.en}</span>{" "}
                      <span className="italic text-muted">
                        — {petition.response.en}
                      </span>
                    </p>
                    <p lang="la" className="prayer-prose text-ink/90">
                      <span>{pickLatinText(petition.call, showLatinAccents)}</span>{" "}
                      <span className="italic text-muted">
                        — {pickLatinText(petition.response, showLatinAccents)}
                      </span>
                    </p>
                  </>
                ) : (
                  <>
                    <p
                      lang={languageMode === "la" ? "la" : "en"}
                      className="prayer-prose"
                    >
                      {languageMode === "la"
                        ? pickLatinText(petition.call, showLatinAccents)
                        : petition.call.en}
                    </p>
                    <p
                      lang={languageMode === "la" ? "la" : "en"}
                      className="prayer-prose shrink-0 italic text-muted"
                    >
                      {languageMode === "la"
                        ? pickLatinText(petition.response, showLatinAccents)
                        : petition.response.en}
                    </p>
                  </>
                )}
              </div>
              );
            })}
          </div>
        </div>
      ))}

      {(litany.concludingVersicle || litany.concludingResponse) && (
        <div className="space-y-2 border-t border-hairline pt-4">
          {litany.concludingVersicle ? (
            <SinglePrayerLine
              line={litany.concludingVersicle}
              showLatinAccents={showLatinAccents}
              showChantMarkers={showChantMarkers}
              languageMode={languageMode}
            />
          ) : null}
          {litany.concludingResponse ? (
            <SinglePrayerLine
              line={litany.concludingResponse}
              showLatinAccents={showLatinAccents}
              showChantMarkers={showChantMarkers}
              languageMode={languageMode}
            />
          ) : null}
        </div>
      )}

      {litany.concludingCollect ? (
        <div className="space-y-2 border-t border-hairline pt-4">
          <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
            {renderBilingualText(
              litany.concludingCollect.title,
              languageMode,
              showLatinAccents,
            )}
          </h3>
          <PrayerView
            prayer={litany.concludingCollect}
            languageMode={languageMode}
            showLatinAccents={showLatinAccents}
            showChantMarkers={showChantMarkers}
          />
        </div>
      ) : null}

      <JumpToCurrent activeKey={activePetition >= 0 ? activePetition : null} />
    </div>
  );
}

interface BilingualPrayerViewProps {
  entry: ResolvedPrayerEntry;
}

export function BilingualPrayerView({ entry }: BilingualPrayerViewProps) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const showChantMarkers = useSettingsStore((s) => s.showChantMarkers);
  const [showPronunciationGuide, setShowPronunciationGuide] = useState(false);

  const showLatinAid = languageMode === "la" || languageMode === "parallel";

  return (
    <div className="space-y-4">
      {entry.kind === "prayer" ? (
        <PrayerView
          prayer={entry.prayer}
          languageMode={languageMode}
          showLatinAccents={showLatinAccents}
          showChantMarkers={showChantMarkers}
        />
      ) : (
        <LitanyView
          litany={entry.litany}
          languageMode={languageMode}
          showLatinAccents={showLatinAccents}
          showChantMarkers={showChantMarkers}
        />
      )}

      {showLatinAid ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowPronunciationGuide((prev) => !prev)}
            aria-expanded={showPronunciationGuide}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Ecclesiastical Latin pronunciation guide</span>
          </button>

          {showPronunciationGuide ? (
            <div className="mt-2 rounded-md border border-hairline bg-page p-3 text-xs leading-relaxed text-muted">
              <p className="font-medium text-ink">
                Roman / Ecclesiastical Pronunciation
              </p>
              <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                <li>
                  <strong className="text-ink">c</strong> before{" "}
                  <span lang="la">e, i, æ, œ</span> = <em>ch</em> (as in{" "}
                  <span lang="la">cæli</span>)
                </li>
                <li>
                  <strong className="text-ink">g</strong> before{" "}
                  <span lang="la">e, i</span> = soft <em>j</em> (as in{" "}
                  <span lang="la">Regína</span>)
                </li>
                <li>
                  <strong className="text-ink">gn</strong> = <em>ny</em> (as in{" "}
                  <span lang="la">Agnus</span>)
                </li>
                <li>
                  <strong className="text-ink">ti</strong> + vowel ={" "}
                  <em>tsee</em> (as in <span lang="la">grátia</span>)
                </li>
                <li>
                  <strong className="text-ink">æ / œ</strong> = <em>eh</em>{" "}
                  (as in <span lang="la">sǽcula</span>)
                </li>
                <li>
                  <strong className="text-ink">j / i</strong> consonantal ={" "}
                  <em>y</em> (as in <span lang="la">Jesu</span>)
                </li>
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
