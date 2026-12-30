import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChoiceCells } from "@/components/choice-cells";
import { PickedField } from "@/components/picked-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { minutesFor } from "@/lib/pace";
import {
  describePlan,
  everyDay,
  finishAsForecast,
  type Summary,
} from "@/lib/summary";
import { targetDateOf } from "@/lib/target-date";
import { AmountChoices } from "./amount-choices";
import {
  backlogOutcomes,
  daysUntil,
  describeChange,
  describeTarget,
  differencesFrom,
  recentDaysPerWeek,
  reviewLimit,
  shortDate,
  type Change,
  type FinishOptions,
  type Option,
  type ReviewLimit,
} from "./finish-target";
import { settingRow } from "./setting-row";
import { useSaveExamPlan } from "./use-exam-plan";

const recently = 0;
const newPerDayChoices = [0, 5, 10, 15, 20, 30];
const reviewsPerRoundChoices = [20, 30, 40, 50];
const weeks = [1, 2, 3, 4, 5, 6, everyDay];

type DailyChoicesProps = {
  summary: Summary;
  newPerDay: number;
  reviewsPerRound: number;
  isOpen: boolean;
  suggestsReviews: boolean;
  onChange: (change: Change) => void;
};

export function DailyChoices({
  summary,
  newPerDay,
  reviewsPerRound,
  isOpen,
  suggestsReviews,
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
    enabled: (hasNewWords || summary.reviewsDue > summary.reviewsInRound) && isOpen,
  });

  const limit =
    options.data && !upcoming && newPerDay > 0
      ? reviewLimit(options.data, reviewsPerRound)
      : undefined;

  function chooseTarget(day: string) {
    setTarget(day);
    if (!day || day > date) save.mutate({ targetDate: day });
  }

  function chooseDays(count: number) {
    setPlanned(count || undefined);
    save.mutate({ daysPerWeek: count });
  }

  const heading = hasNewWords
    ? `${upcoming ? `${shortDate(upcoming, date)} 前學過` : "學完"}${attendance ? `（${attendance}）` : ""}`
    : undefined;
  const outcomes = (counts: number[], chosen: number, found: Option[] = []) => {
    const differences = differencesFrom(chosen, found);
    const backlogs = backlogOutcomes(found);
    return [...new Set([...counts, ...found.map(({ count }) => count)])]
      .toSorted((a, b) => a - b)
      .map((count) => {
        const backlog = backlogs.get(count);
        const option = found.find((other) => other.count === count);
        return {
          count,
          ...(backlog && { backlog }),
          ...(option && option.days > 0 && {
            outcome: describeOption(option, date, upcoming, (days) =>
              finishAsForecast(summary, days, isAsLately),
            ),
            difference: differences.get(count),
          }),
        };
      });
  };

  return (
    <div className="divide-y border-t">
      {hasNewWords && (
        <AmountChoices
          name="new-per-day"
          title="每天新單字"
          startsOpen={!suggestsReviews}
          heading={heading}
          choices={outcomes(
            [...newPerDayChoices, newPerDay],
            newPerDay,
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
          limit={
            limit && {
              from: limit.from,
              notice: (
                <ReviewLimitNotice
                  {...limit.wider}
                  reviewsNow={reviewsPerRound}
                  finish={finishAsForecast(
                    summary,
                    limit.wider.days,
                    isAsLately,
                  )}
                  onChange={onChange}
                />
              ),
            }
          }
          onChange={(count) => onChange({ newPerDay: count })}
        />
      )}
      <AmountChoices
        name="reviews-per-round"
        title="每天最多複習"
        startsOpen={suggestsReviews}
        heading={newPerDay > 0 ? heading : undefined}
        choices={outcomes(
          [...reviewsPerRoundChoices, reviewsPerRound],
          reviewsPerRound,
          options.data?.reviewsPerRound,
        ).map((choice) => ({
          ...choice,
          minutes: minutesFor(
            choice.count + Math.min(newPerDay, summary.notIntroduced) * 2,
          ),
        }))}
        chosen={reviewsPerRound}
        onChange={(count) => onChange({ reviewsPerRound: count })}
      />
      {hasNewWords && (
        <div className="divide-y">
          <div className={settingRow}>
            <Label htmlFor="target-date" className="text-base font-normal">
              有考試或目標日期
            </Label>
            <div className="flex flex-wrap items-center">
              <PickedField
                id="target-date"
                type="date"
                min={dayAfter(date)}
                value={target}
                shown={target ? fullDate(target) : "選日期"}
                onChange={chooseTarget}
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
          <div className="@container pt-3.5 pb-5">
            <span aria-hidden>一週打算做完幾天</span>
            <ChoiceCells
              label="一週打算做完幾天"
              className="mt-1 grid grid-cols-4 @md:grid-cols-8"
              choices={[
                ...(recentDays
                  ? [
                      {
                        value: recently,
                        label: `照最近這樣（${summary.latelyDays} 天來 ${summary.activeLately} 天）`,
                        className: "col-span-full py-1.5 text-balance",
                      },
                    ]
                  : []),
                ...weeks.map((count) => ({
                  value: count,
                  label: count === everyDay ? "每天" : `${count} 天`,
                  spoken: describePlan({ daysPerWeek: count }),
                  className: count === everyDay ? "col-span-2" : undefined,
                })),
              ]}
              chosen={planned ?? (recentDays ? recently : everyDay)}
              onChoose={chooseDays}
            />
          </div>
          {(save.error ?? options.error) && (
            <p role="alert" className="py-3 text-destructive">
              {(save.error ?? options.error)?.message}
            </p>
          )}
        </div>
      )}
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
      {text && <p className="mb-3">{text}</p>}
      {change && (
        <>
          <Button
            className="h-auto min-h-12 max-w-full py-2 text-base whitespace-normal"
            onClick={() => onChange(change)}
          >
            {describeChange(change)}，就學得完整本
          </Button>
          <p className="mt-2 text-muted-foreground">
            每天最多約 {minutesAfter(change)} 分鐘，現在是 {minutesNow} 分鐘
          </p>
        </>
      )}
    </div>
  );
}

type ReviewLimitNoticeProps = ReviewLimit["wider"] & {
  reviewsNow: number;
  finish: string;
  onChange: (change: Change) => void;
};

function ReviewLimitNotice({
  reviewsPerRound,
  saved,
  finish,
  reviewsNow,
  onChange,
}: ReviewLimitNoticeProps) {
  return (
    <>
      <p className="font-bold">卡在複習：每天最多 {reviewsNow} 個</p>
      <Button
        variant="outline"
        className="mt-2 h-auto min-h-11 max-w-full px-3 py-2 text-base whitespace-normal"
        onClick={() => onChange({ reviewsPerRound })}
      >
        複習改成 {reviewsPerRound} 個，
        <span className="whitespace-nowrap">
          {saved ? `早 ${saved}` : `${finish}學完`}
        </span>
      </Button>
    </>
  );
}

function dayAfter(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

function fullDate(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return `${year} 年 ${month} 月 ${date} 日`;
}

function describeOption(
  { days, learnedByTarget }: Option,
  date: string,
  target: string,
  finishAfter: (days: number) => string,
) {
  if (!target || learnedByTarget === undefined) return finishAfter(days);
  return daysUntil(date, target) > days
    ? "整本學完"
    : `約 ${learnedByTarget} 個`;
}
