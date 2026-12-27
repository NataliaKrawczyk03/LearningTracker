import { Link } from 'react-router-dom';
import { Stagger, StaggerItem } from '../components/motion';
import { Brand } from '../components/ui';
import { APP_NAME } from '../config';

const FEATURES = [
  { title: 'Cele w minutach', text: 'Każdy temat ma własny cel dzienny i tygodniowy, kolor i skrót.' },
  { title: 'Kalendarz wpisów', text: 'Widzisz każdy dzień na mapie: ile czasu i nad czym.' },
  { title: 'Podsumowanie tygodnia', text: 'Wykres dzień po dniu, notatki i porównanie z poprzednim tygodniem.' },
];

export function StartPage() {
  return (
    <>
      <main className="wrap flex w-full flex-1 flex-col items-center pt-[72px] text-center">
        <div className="flex items-center gap-4">
          <Brand size={64} />
        </div>
        <h1 className="display mt-8 max-w-[640px] text-[28px]">
          Zapisuj, ile się uczysz, i patrz, jak rośnie seria.
        </h1>
        <p className="mt-3.5 max-w-[560px] text-base text-text-2">
          Ustal cele w minutach na dzień i tydzień, dodawaj wpis po każdej sesji, a {APP_NAME} policzy postęp,
          serię i podsumowanie tygodnia.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/rejestracja" className="btn btn-primary min-w-40">Załóż konto</Link>
          <Link to="/logowanie" className="btn btn-ghost min-w-40">Zaloguj się</Link>
        </div>

        <Stagger as="section" className="mt-[72px] grid w-full grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4" aria-label="Co potrafi" delay={0.3} interval={0.1}>
          {FEATURES.map((feature, position) => (
            <StaggerItem key={feature.title} className="card flex flex-col gap-2 px-[22px] py-5 text-left">
              <span className="mono text-xs text-ui">{String(position + 1).padStart(2, '0')}</span>
              <h2 className="text-[17px] font-semibold">{feature.title}</h2>
              <p className="text-sm text-text-2">{feature.text}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </main>
      <footer className="p-6 text-center text-xs text-text-3">[Made by awesome ppl @ https://github.com/NataliaKrawczyk03/LearningTracker]</footer>
    </>
  );
}
