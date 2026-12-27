import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { DayStrip } from '../components/DayStrip';
import { CountUp, Stagger, StaggerItem } from '../components/motion';
import { StreakFlame } from '../components/StreakFlame';
import { TimerCard } from '../components/StudyTimer';
import { CheckIcon, GoalChip, Loading, ProgressBar, ProgressRing, StarIcon } from '../components/ui';
import { fadeUp } from '../lib/animation';
import { useOnEntriesChanged } from '../lib/dataEvents';
import { dayOfMonth, formatDayHeading, startOfWeek, todayIso, weekdayShort } from '../lib/dates';
import { fireCardStyle, isOnFire } from '../lib/fire';
import { goalsPlannedOn } from '../lib/schedule';
import { goalColorStyle } from '../lib/styleHelpers';
import { useGoals } from '../lib/useGoals';
import { useLoad } from '../lib/useLoad';

const MotionLink = motion.create(Link);

export function DashboardPage() {
  const { user } = useAuth();
  const today = todayIso();
  const goals = useGoals();
  const daySummary = useLoad(() => api.getDaySummary(today), [today]);
  const weekSummary = useLoad(() => api.getWeekSummary(startOfWeek(today)), [today]);
  const streak = useLoad(() => api.getStreak(), []);

  useOnEntriesChanged(() => {
    daySummary.reload();
    weekSummary.reload();
    streak.reload();
    goals.reload();
  });

  if (!goals.data || !daySummary.data || !weekSummary.data || !streak.data) {
    return <main className="wrap"><Loading /></main>;
  }

  const day = daySummary.data;
  const week = weekSummary.data;
  const todaysGoals = goalsPlannedOn(goals.data, today);
  const minutesLeft = Math.max(0, day.goal_minutes - day.total_minutes);
  const heroLine = day.is_rest_day
    ? 'Dziś nie masz zaplanowanych celów — seria się nie przerwie'
    : minutesLeft > 0 ? `Brakuje ${minutesLeft} min do dziennego celu` : 'Dzienny cel zrobiony';
  const minutesByGoal = new Map(day.by_goal.map((item) => [item.goal_id, item.minutes]));
  const doneCount = todaysGoals.filter((goal) => (minutesByGoal.get(goal.id) ?? 0) >= goal.daily_minutes).length;
  const dayPercent = day.goal_minutes ? Math.round((day.total_minutes / day.goal_minutes) * 100) : 0;
  const weekPercent = week.goal_minutes ? Math.round((week.total_minutes / week.goal_minutes) * 100) : 0;
  const onFire = isOnFire(streak.data.current);

  return (
    <main className="wrap">
      <Stagger as="section" className="flex flex-col items-center gap-2.5 pt-12 pb-9 text-center" interval={0.08}>
        <motion.p variants={fadeUp} className="eyebrow">{formatDayHeading(today)}</motion.p>
        <motion.h1 variants={fadeUp} className="display text-5xl">Witaj, {user?.login}!</motion.h1>
        <motion.p variants={fadeUp} className="text-base text-text-2">
          {heroLine}
          {' · '}seria {streak.data.current} dni z rzędu
        </motion.p>
      </Stagger>

      <motion.div variants={fadeUp} initial="hidden" animate="shown" transition={{ delay: 0.1 }}>
        <TimerCard goals={goals.data} />
      </motion.div>

      <Stagger as="section" className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4" aria-label="Podsumowanie" delay={0.15} interval={0.08}>
        <StaggerItem className="card flex items-center gap-5 px-6 py-5">
          <ProgressRing ratio={day.is_rest_day ? 0 : day.total_minutes / (day.goal_minutes || 1)} label={`Dziś ${dayPercent} procent celu`} />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-text-2">Dziś</span>
            {day.is_rest_day ? (
              <>
                <span className="display text-4xl">wolne</span>
                <span className="mono text-[13px] text-text-3"><CountUp value={day.total_minutes} /> min dziś</span>
              </>
            ) : (
              <>
                <span className="display text-4xl"><CountUp value={dayPercent} suffix="%" /></span>
                <span className="mono text-[13px] text-text-3"><CountUp value={day.total_minutes} /> / {day.goal_minutes} min</span>
              </>
            )}
          </div>
        </StaggerItem>
        <StaggerItem className="card flex items-center gap-5 px-6 py-5">
          <ProgressRing ratio={week.total_minutes / (week.goal_minutes || 1)} label={`Ten tydzień ${weekPercent} procent celu`} />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-text-2">Ten tydzień</span>
            <span className="display text-4xl"><CountUp value={weekPercent} suffix="%" /></span>
            <span className="mono text-[13px] text-text-3"><CountUp value={week.total_minutes} /> / {week.goal_minutes} min</span>
          </div>
        </StaggerItem>
        <StaggerItem
          className={`streak-card relative flex flex-col justify-center gap-2.5 overflow-hidden rounded-lg px-6 py-5 ${
            onFire ? 'is-on-fire' : 'bg-ui text-on-ui'}`}
          style={onFire ? fireCardStyle() : undefined}
        >
          <StreakFlame days={streak.data.current} />
          <span className="text-sm font-semibold">Seria dni</span>
          <div className="flex items-baseline gap-2">
            <span className="display text-[44px]"><CountUp value={streak.data.current} /></span>
            <span className="font-semibold">dni z rzędu</span>
          </div>
          <div className="flex gap-1.5" role="img"
            aria-label={`Ostatnie 7 dni: ${streak.data.last_seven_days.filter((item) => item.has_entry).length} z 7 z wpisem`}>
            {streak.data.last_seven_days.map((item, position) => (
              <motion.span key={item.date} title={`${weekdayShort(item.date)} ${dayOfMonth(item.date)}`}
                className={item.has_entry ? 'streak-dot is-filled' : 'streak-dot'}
                initial={{ scale: 0 }} animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 15, delay: 0.5 + position * 0.06 }} />
            ))}
          </div>
          <span className="text-[13px] opacity-85">Najdłuższa: {streak.data.longest} dni</span>
        </StaggerItem>
      </Stagger>

      <motion.div className="mt-4" variants={fadeUp} initial="hidden" animate="shown" transition={{ delay: 0.35 }}>
        <DayStrip />
      </motion.div>

      <div className="mt-4 flex flex-wrap items-start gap-4">
        <section className="card min-w-0 flex-[999_1_560px] px-6 pt-5 pb-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="display text-[22px]">Na dziś</h2>
            {todaysGoals.length > 0 && (
              <span className="text-sm text-text-2">{doneCount} z {todaysGoals.length} celów zrobione</span>
            )}
          </div>
          {todaysGoals.length === 0 ? (
            <p className="text-text-2">
              Na dziś nie ma zaplanowanych celów. Dni ustawiasz przy każdym celu w <Link to="/cele">Celach</Link>.
            </p>
          ) : (
            <Stagger className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3" delay={0.45}>
              {todaysGoals.map((goal, position) => {
                const minutes = minutesByGoal.get(goal.id) ?? 0;
                return (
                  <MotionLink key={goal.id} to={`/wpis?goal=${goal.id}`} style={goalColorStyle(goal.color)}
                    className="card flex flex-col gap-2.5 bg-bg px-4 py-3.5 text-text no-underline hover:border-ui hover:text-text"
                    title={`Dodaj wpis: ${goal.name}`} variants={fadeUp} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
                    <div className="flex items-center justify-between">
                      <GoalChip goal={goal} />
                      {minutes >= goal.daily_minutes && <span className="done"><CheckIcon /> zrobione</span>}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <strong className="text-[15px]">{goal.name}</strong>
                      <span className="mono text-[13px] text-text-3">{minutes} / {goal.daily_minutes} min</span>
                    </div>
                    <ProgressBar tone="goal" value={minutes} max={goal.daily_minutes} delay={0.7 + position * 0.08} />
                  </MotionLink>
                );
              })}
            </Stagger>
          )}
        </section>

        <section className="card min-w-0 flex-[1_1_300px] px-6 pt-5 pb-6">
          <h2 className="display text-[22px]">Postęp w tygodniu</h2>
          <p className="mono mt-1.5 mb-[18px] text-[13px] text-text-3">cel zależy od zaplanowanych celów</p>
          <div className="flex flex-col gap-3">
            {week.days.map((weekDay, position) => {
              const isFuture = weekDay.date > today;
              const isRest = weekDay.is_rest_day && !weekDay.total_minutes;
              return (
                <div key={weekDay.date} className="grid grid-cols-[60px_1fr_72px] items-center gap-3"
                  title={isRest ? 'Dzień wolny' : `${weekDay.total_minutes} z ${weekDay.goal_minutes} min`}>
                  <span className={`mono inline-flex items-center gap-1 text-[13px] ${weekDay.date === today ? 'font-extrabold text-text' : 'text-text-2'}`}>
                    {weekdayShort(weekDay.date)} {dayOfMonth(weekDay.date)}
                    {weekDay.goal_minutes > 0 && weekDay.total_minutes >= weekDay.goal_minutes && <StarIcon label="ponad cel" />}
                  </span>
                  <ProgressBar value={weekDay.total_minutes} max={weekDay.goal_minutes} delay={0.6 + position * 0.07} />
                  <span className="mono text-right text-[13px] text-text-2">
                    {isRest ? 'wolne' : isFuture ? `cel ${weekDay.goal_minutes}` : `${weekDay.total_minutes} min`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
