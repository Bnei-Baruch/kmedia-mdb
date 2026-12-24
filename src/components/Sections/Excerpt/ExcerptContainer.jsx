import { useEffect, useState } from 'react';

import excerpts from './excerpts';
import { DEFAULT_CONTENT_LANGUAGE } from '../../../helpers/consts';
import MenuLanguageSelector from '../../../components/Language/Selector/MenuLanguageSelector';
import { selectSuitableLanguage } from '../../../helpers/language';

const renderer = ({ minutes, seconds, completed }) => {
  if (completed) {
    return <span>You are good to go!</span>;
  }

  minutes = minutes >= 10 ? minutes : `0${minutes}`;
  seconds = seconds >= 10 ? seconds : `0${seconds}`;
  return <span style={{ direction: 'ltr', fontSize: '3em' }}>{minutes}:{seconds}</span>;

};

const chooseExcerpt = language => {
  const items = excerpts[language] || excerpts[DEFAULT_CONTENT_LANGUAGE];
  return items[Math.floor(Math.random() * items.length)];
};

const calculateTimeLeft = finalDate => {
  const difference = (finalDate - +new Date()) / 1000;

  return {
    days     : Math.floor(difference / (60 * 60 * 24)),
    hours    : Math.floor((difference / (60 * 60)) % 24),
    minutes  : Math.floor((difference / 60) % 60),
    seconds  : Math.floor(difference % 60),
    completed: difference <= 0
  };
};

const FIVE_MINUTES = 5 * 60 * 1000;
const nowPlus5min  = () => +Date.now() + FIVE_MINUTES;

// Server and first client render must match (no clock, no random): the countdown
// starts at 05:00 and the excerpt is picked once the page is hydrated.
const initialTimeLeft = { minutes: 5, seconds: 0, completed: false };

const Countdown = ({ finalDate }) => {
  const [timeLeft, setTimeLeft] = useState(initialTimeLeft);

  useEffect(() => {
    if (!finalDate) return undefined;

    setTimeLeft(calculateTimeLeft(finalDate));
    const timer = setInterval(() => {
      const t = calculateTimeLeft(finalDate);
      if (t.completed) {
        clearInterval(timer);
      } else {
        setTimeLeft(t);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [finalDate]);

  return renderer(timeLeft);
};

const ExcerptContainer = () => {
  const excerptsLanguages                       = Object.keys(excerpts);
  const defaultLanguage                         = selectSuitableLanguage(excerptsLanguages, excerptsLanguages, DEFAULT_CONTENT_LANGUAGE);
  const [selectedLanguage, setSelectedLanguage] = useState(defaultLanguage);

  const [excerpt, setExcerpt]     = useState(null);
  const [finalDate, setFinalDate] = useState(null);

  useEffect(() => {
    setExcerpt(chooseExcerpt(selectedLanguage));
    setFinalDate(nowPlus5min());
  }, [selectedLanguage]);

  const handleLanguageChanged = selectedLanguage => setSelectedLanguage(selectedLanguage);

  return (
    <div style={{ padding: '20px', textAlign: 'justify' }}>
      <MenuLanguageSelector
        languages={excerptsLanguages}
        selected={selectedLanguage}
        onLanguageChange={handleLanguageChanged}
        multiSelect={false}
      />
      <h1 className="text-center text-green-600 text-4xl">
        <Countdown finalDate={finalDate}/>
      </h1>
      <div className="max-w-prose mx-auto">
        {excerpt}
      </div>
      <br/>
      <br/>
    </div>
  );
};

export default ExcerptContainer;
