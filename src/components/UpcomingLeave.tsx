import React from 'react';
import {activeUpcomingLeave, UpcomingLeaveFields} from '../utils/upcomingLeave';
import {useNoticeClock} from '../utils/useNoticeClock';
import {suppressKristaIntake} from '../utils/practitionerIntakePause';
export const UpcomingLeave: React.FC<{practitioner: UpcomingLeaveFields & {name?: string}}> = ({practitioner}) => {
  const now = useNoticeClock();
  const text = activeUpcomingLeave(suppressKristaIntake(practitioner), new Date(now));
  return text ? <section className="alert my-2 block" style={{backgroundColor:'#F0EAF5',color:'#302448',borderColor:'#D8CBE4'}} aria-label="Upcoming leave"><strong>Upcoming leave — client notice</strong><div className="whitespace-pre-line">{text}</div></section> : null;
};
