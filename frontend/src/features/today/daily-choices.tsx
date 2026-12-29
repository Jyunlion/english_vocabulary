import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { minutesFor } from "@/lib/pace";
import {
  describePlan,
  everyDay,
  finishDate,
  type Summary,
} from "@/lib/summary";
import { targetDateOf } from "@/lib/target-date";
import { AmountChoices } from "./amount-choices";
import {
  daysUntil,
  describeChange,
  describeTarget,
  recentDaysPerWeek,
  shortDate,
  type Change,
  type FinishOptions,
  type Option,
} from "./finish-target";
import { settingRow } from "./setting-row";
import { useSaveExamPlan } from "./use-exam-plan";

const recently = "recently";
const newPerDayChoices = [0, 5, 10, 15, 20, 30];
const reviewsPerRoundChoices = [20, 30, 40, 50];
const weeks = [everyDay, 6, 5, 4, 3, 2, 1];

type DailyChoicesProps = {
  summary: Summary;
  newPerDay: number;
  reviewsPerRound: number;
  isOpen: boolean;
  onChange: (change: Change) => void;
};

export function DailyChoices({
  summary,
  newPerDay,
  reviewsPerRound,
  isOpen,
  onChange,
}: DailyChoicesProps) {
  const { date } = summary;
  const hasNewWords = summary.notIntroduced > 0;
  const recentDays = recentDaysPerWeek(summary);
  const [planned, setPlanned] = useState(summary.daysPerWeek);
  const daysPerWeek = planned ?? everyDay;
  const [target, setTarget] = useState(targetDateOf(summary));
  const attendance = daysPerWeek < everyDay ? `一週來 ${planned} 天` : null;
  const save = useSaveExamPlan();
  const upcoming = target > date ? target : "";
  const isAsLately = planned === undefined && recentDays !== null;
  const pace = isAsLately ? "recent" : daysPerWeek;
  const options = useQuery({
    queryKey: [
      "summary",
      "finish-options",
      summary.newPerDay,
      summary.reviewsPerRound,
      pace,
      upcoming,
    ],
    queryFn: () =>
      api<FinishOptions>(
        `/finish-options?daysPerWeek=${pace}${upcoming && `&target=${upcoming}`}`,
      ),
    placeholderData: keepPreviousData,
    enabled: hasNewWords && isOpen,
  });

  function chooseTarget(day: string) {
    setTarget(day);
    if (!day || day > date) save.mutate({ targetDate: day });
  }

  function chooseDays(chosen: string) {
    const count = chosen === recently ? 0 : Number(chosen);
    setPlanned(count || undefined);
    save.mutate({ daysPerWeek: count });
  }

  const heading = hasNewWords
    ? `${upcoming ? `${shortDate(upcoming, date)} 前學過` : "學完"}${attendance ? `（${attendance}）` : ""}`
    : undefined;
  const outcomes = (counts: number[], found: Option[] = []) => {
    const lasting = ({ days, learnedByTarget }: Option) =>
      learnedByTarget ?? days;
    const longest = Math.max(1, ...found.map(lasting));
    return [...new Set([...counts, ...found.map(({ count }) => count)])]
      .toSorted((a, b) => a - b)
      .map((count) => {
        const option = found.find((other) => other.count === count);
        return {
          count,
          ...(option && {
            outcome: describeOption(option, date, upcoming),
            share: lasting(option) / longest,
          }),
        };
      });
  };

  return (
    <div className="divide-y border-t">
      {hasNewWords && (
        <div className="divide-y">
          <div className={settingRow}>
            <Label
              htmlFor="days-per-week"
              className="shrink-0 text-base font-normal"
            >
              我打算
            </Label>
            <select
              id="days-per-week"
              className="h-11 max-w-full border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              value={planned ?? (recentDays ? recently : everyDay)}
              onChange={(event) => chooseDays(event.target.value)}
            >
              {recentDays && (
                <option value={recently}>
                  照最近這樣（{summary.latelyDays} 天來 {summary.activeLately}{" "}
                  天）
                </option>
              )}
              {weeks.map((count) => (
                <option key={count} value={count}>
                  {describePlan({ daysPerWeek: count })}
                </option>
              ))}
            </select>
          </div>
          <div className={settingRow}>
            <Label htmlFor="target-date" className="text-base font-normal">
              有考試或目標日期
            </Label>
            <div className="flex items-center">
              <input
                id="target-date"
                type="date"
                className="h-11 border bg-background px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                min={dayAfter(date)}
                value={target}
                onChange={(event) => chooseTarget(event.target.value)}
              />
              {target && (
                <Button
                  variant="ghost"
                  className="h-11 text-base"
                  onClick={() => chooseTarget("")}
                >
                  清除
                </Button>
              )}
            </div>
            {target && !upcoming && (
              <p className="w-full">這一天已經過了，可以選新的日期。</p>
            )}
          </div>
          {upcoming && options.data && !options.isPlaceholderData && (
            <TargetVerdict
              {...describeTarget(options.data, summary, upcoming)}
              minutesAfter={(change) =>
                minutesFor(
                  (change.reviewsPerRound ?? reviewsPerRound) +
                    (change.newPerDay ?? newPerDay) * 2,
                )
              }
              minutesNow={minutesFor(reviewsPerRound + newPerDay * 2)}
              onChange={onChange}
            />
          )}
          {(save.error ?? options.error) && (
            <p role="alert" className="py-3 text-destructive">
              {(save.error ?? options.error)?.message}
            </p>
          )}
        </div>
      )}
      {hasNewWords && (
        <AmountChoices
          name="new-per-day"
          title="每天新單字"
          startsOpen
          heading={heading}
          choices={outcomes(
            [...newPerDayChoices, newPerDay],
            options.data?.newPerDay,
          ).map((choice) => ({
            ...(choice.count === 0 && { outcome: "只複習" }),
            ...choice,
            minutes: minutesFor(
              reviewsPerRound +
                Math.min(choice.count, summary.notIntroduced) * 2,
            ),
          }))}
          chosen={newPerDay}
          onChange={(count) => onChange({ newPerDay: count })}
        />
      )}
      <AmountChoices
        name="reviews-per-round"
        title="每天最多複習"
        heading={newPerDay > 0 ? heading : undefined}
        choices={outcomes(
          [...reviewsPerRoundChoices, reviewsPerRound],
          newPerDay > 0 ? options.data?.reviewsPerRound : undefined,
        ).map((choice) => ({
          ...choice,
          minutes: minutesFor(
            choice.count + Math.min(newPerDay, summary.notIntroduced) * 2,
          ),
        }))}
        chosen={reviewsPerRound}
        onChange={(count) => onChange({ reviewsPerRound: count })}
      />
    </div>
  );
}

type TargetVerdictProps = ReturnType<typeof describeTarget> & {
  minutesAfter: (change: Change) => number;
  minutesNow: number;
  onChange: (change: Change) => void;
};

function TargetVerdict({
  text,
  change,
  minutesAfter,
  minutesNow,
  onChange,
}: TargetVerdictProps) {
  return (
    <div className="py-4">
      <p>{text}</p>
      {change && (
        <>
          <Button
            className="mt-3 h-auto min-h-12 max-w-full py-2 text-base whitespace-normal"
            onClick={() => onChange(change)}
          >
            {describeChange(change)}
          </Button>
          <p className="mt-2 text-muted-foreground">
            每天最多約 {minutesAfter(change)} 分鐘，現在是 {minutesNow} 分鐘
          </p>
        </>
      )}
    </div>
  );
}

function dayAfter(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

function describeOption(
  { days, learnedByTarget }: Option,
  date: string,
  target: string,
) {
  if (!target || learnedByTarget === undefined) return finishDate(date, days);
  return daysUntil(date, target) > days
    ? "整本學完"
    : `約 ${learnedByTarget} 個`;
}
