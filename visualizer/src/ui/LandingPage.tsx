import type { LessonScript } from '../lessons/types';
import { RECORDED_SESSION, recordedSeconds } from '../live/recordedSession';
import { RunsList } from '../live/RunsList';
import { lessonAddress } from './LessonPicker';
import { LessonThumbnail } from './LessonThumbnail';

/** "Lesson 3: Context isolation" becomes the number and the name, so the card can set them apart. */
function splitTitle(title: string): { label: string; name: string } {
  const [label, ...rest] = title.split(': ');
  return rest.length === 0 ? { label: '', name: title } : { label, name: rest.join(': ') };
}

/** The first page a learner sees: every lesson, and the runs from their own labs. */
export function LandingPage({ lessons }: { lessons: readonly LessonScript[] }) {
  return (
    <main className="landing">
      <header className="landing-head">
        <h1>Subagents and agent swarms</h1>
        <p>
          Short animated lessons about how AI agents hand work to each other. Each lesson teaches one idea and takes a minute or two. Start
          with lesson 0, which explains how to read the pictures.
        </p>
      </header>

      <section aria-labelledby="lessons-heading">
        <h2 id="lessons-heading">Lessons</h2>
        <ol className="cards">
          {lessons.map((lesson) => {
            const { label, name } = splitTitle(lesson.title);
            return (
              <li key={lesson.id}>
                <a className="panel card" href={lessonAddress(lesson.id)}>
                  <LessonThumbnail script={lesson} />
                  <span className="card-label">
                    {label} · {Math.round(lesson.duration)} seconds
                  </span>
                  <span className="card-name">{name}</span>
                  <span className="card-principle">{lesson.principle}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="real-heading">
        <h2 id="real-heading">A real session</h2>
        <ol className="cards">
          <li>
            <a className="panel card" href={RECORDED_SESSION.address}>
              <span className="card-label">Recorded · {Math.round(recordedSeconds(RECORDED_SESSION.events))} seconds at real speed</span>
              <span className="card-name">{RECORDED_SESSION.title}</span>
              <span className="card-principle">The same pictures, drawn from a real Claude Code session: every layer of the harness, and two subagents working at once.</span>
            </a>
          </li>
        </ol>
      </section>

      <section aria-labelledby="runs-heading">
        <h2 id="runs-heading">My runs</h2>
        <RunsList />
      </section>
    </main>
  );
}
