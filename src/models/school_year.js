/**
 * Grades that move up by themselves. A kid's grade is saved with the day it was
 * right, and the app counts the school years that have started since. Nothing in
 * the Sheet changes when a year starts, so a grade can't be moved up twice.
 */

/** The grades that follow each other. Pre-school lasts several years, so it stays until someone changes it. */
const GRADE_STEPS_ = ['nursery_1', 'nursery_2', 'kindergarten_1', 'kindergarten_2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const MONTH_NUMBERS_ = { january: 1, april: 4, june: 6, july: 7, august: 8, september: 9 };

/** Where a grade is in GRADE_STEPS_, or -1. Few schools have a K3, so it is beside K2 and both lead to Primary 1. */
function gradeStep_(grade) {
  return GRADE_STEPS_.indexOf(grade === 'kindergarten_3' ? 'kindergarten_2' : grade);
}

/** The grade someone is in today, or on another day. */
function currentGrade_({ grade, grade_on, created_at, school_id }, day = today_()) {
  // Grades from before the app kept the day count from when the person was added.
  const since = grade_on || (created_at ? Utilities.formatDate(created_at, APP.timeZone, 'yyyy-MM-dd') : '');
  if (gradeStep_(grade) < 0 || !since || since >= day) return grade;
  const schools = once_('schools by id', () => Object.fromEntries(School.all().map((school) => [school.id, school])));
  return gradeAfter_(grade, since, day, schoolYearStart_(schools[school_id]));
}

/** `month` is the number of the month the school year starts in. */
function gradeAfter_(grade, since, day, month) {
  const yearsStarted = (date) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) >= month ? 1 : 0);
  const step = gradeStep_(grade);
  const years = yearsStarted(day) - yearsStarted(since);
  if (step < 0 || years <= 0) return grade;
  return GRADE_STEPS_[Math.min(step + years, GRADE_STEPS_.length - 1)];
}

/** The month a school's year starts: what was chosen for it, or else what is usual. Without a school, the country's own. */
function schoolYearStart_(school) {
  return MONTH_NUMBERS_[(school && school.year_starts) || usualYearStart_(school ? school.name : '')];
}

/** What is usual for a school with this name in the church's country. */
function usualYearStart_(name) {
  const { yearStarts = 'january', international } = COUNTRIES[APP.country];
  if (!international || !name) return yearStarts;
  const key = nameKey_(name);
  if (international.exceptions.test(key)) return yearStarts;
  return key.includes('international') || international.schools().some((school) => nameKey_(school) === key) ? international.yearStarts : yearStarts;
}
