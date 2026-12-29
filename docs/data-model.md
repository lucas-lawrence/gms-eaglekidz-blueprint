# Planned data model

> **This is a proposal. Nothing here has been built yet.** The [database diagram](erd.md) shows what exists now. Read [How Eaglekidz is organised](ministry.md) first for the terms.

```mermaid
erDiagram
    ADDRESS |o--o{ PERSON : "home of"
    ADDRESS |o--o{ CONNECT_GROUP : "usual meeting place of"
    GUARDIAN |o--o{ PERSON : "looks after"
    PERSON |o--o{ PERSON : "follows up"
    PERSON |o--o{ CONNECT_GROUP : coaches
    PERSON ||--o{ GROUP_MEMBERSHIP : has
    CONNECT_GROUP ||--o{ GROUP_MEMBERSHIP : has
    CONNECT_GROUP ||--o{ MEETING : holds
    MEETING ||--o{ ATTENDANCE : has
    PERSON ||--o{ ATTENDANCE : has
    PERSON ||--o{ COURSE_RECORD : takes
    PERSON ||--o{ GRADUATION : has
    PERSON ||--o{ MINISTRY_MEMBERSHIP : has
    MINISTRY ||--o{ MINISTRY_MEMBERSHIP : has
    PERSON |o--o{ USER : "signs in as"
```

## Models

| Model | One row is | Columns |
|---|---|---|
| `Person` | A kid or a minister | See the next table |
| `Guardian` | A parent or guardian. Siblings share them. | full name, WhatsApp number, relationship |
| `Address` | A place | label, street, unit, area, postal code, map link, notes |
| `ConnectGroup` | A CG | name, class, coach, usual meeting place, meeting day and time, active |
| `GroupMembership` | One person's time in one CG | person, CG, role (member, leader or tandem), start date, end date |
| `Meeting` | One CG meeting | CG, date, address if it wasn't the usual place |
| `Attendance` | One person who came to a meeting | meeting, person |
| `CourseRecord` | One person's MSJ or CGT course | person, course, status (joined or passed), date |
| `Graduation` | One move to the next class | person, old class, new class or AOG, date, who recorded it |
| `Ministry` | A ministry people can join | name, active |
| `MinistryMembership` | One person's time in a ministry | person, ministry, start date, end date |
| `User` (exists) | Someone who can sign in | add: the person they are |

### Person

| Column | Notes |
|---|---|
| Full name | Required |
| Type | Kid or minister |
| Date of birth | Required for kids, because several rules depend on it |
| Gender | |
| WhatsApp number | Optional, because young kids may not have one |
| Address | Points to `Address` |
| Main and second guardian | Point to `Guardian`. A kid needs at least the main one. |
| School, grade | Optional |
| Class | Little Eagle to Voltage. Suggested from the grade for a new kid, then only changed by a leader. |
| Position | From Simpatisan to Pastor |
| NIJ | Text, can't repeat, and empty until they receive it |
| Water baptised, and the date | The date is optional |
| Holy Spirit baptised | Yes or no |
| Followed up by | Points to another `Person`. For a Coach or Team Leader, this is who leads them. Not used for a CG Leader, whose CG already has a coach. |
| Status | Active, graduated to AOG, or left, with the date it changed |
| Notes | |

**Worked out, not stored:** age, current CG, and number of CG meetings attended. They are always up to date this way.

## Why it works this way

- **One model for kids and ministers.** A kid can lead a CG or coach, and may become a minister later. Their record stays the same.
- **Memberships have dates.** When a kid moves or a leader changes, the app ends the old row and starts a new one. Nothing is overwritten, so past groups and leaders stay visible.
- **Guardians and addresses are shared.** Siblings point to the same ones. A CG that meets at a kid's home points to the same address, so it is corrected in one place.
- **The coach is set on the CG.** The CG stays with its Coach when its leader changes. In a small church, this can be a Team Leader or the Pastor.
- **Above that, following up is the chain of leaders.** A Coach can be followed up by a Team Leader or straight by the Pastor, so no layer is required.
- **Following up can differ from leading.** A Member can be followed up by a Sponsor instead of their CG leader.
- **Courses have their own rows.** There is no need for a column per course, and each one keeps its date.
- **The app suggests, a leader decides.** When someone meets every requirement, the app shows that they are ready for the next position. It never changes the position by itself.

## Rules the app must check

1. A kid below Coach has only one current CG. A kid without one is allowed for a short time, but shown in a list to follow up.
2. A CG has one current leader and at most one current tandem. The tandem is a minister.
3. A Sponsor-to-be or Sponsor has a current CG.
4. The person who follows someone up is a Sponsor or above, and has a higher position than they do.
5. The person who coaches a CG is a Coach or above.
6. MSJ 1 needs the person to be at least 10 and a half on the course date.
7. A Member or above has passed MSJ 1, attended 8 CG meetings and has a NIJ.
8. CGT 1 needs a NIJ.
9. A Sponsor or above has passed CGT 1. A CG Leader or above has passed CGT 2. A Coach without CGT 3 is allowed, and shown as still needing it.
10. Joining a ministry needs MSJ 1.
11. Water baptism needs the person to be at least 12 on the date, or today if there is no date.
12. A kid's class matches the class of the CG they are a member of. A kid who leads a CG can be in a different class.

**Exceptions:** an admin can go past rules 6 to 11 by writing a reason. Without this, people who already hold a position but have incomplete old records could not be added.

## The Graduate button

It is on a kid's page, for Coaches and above. A Coach can only graduate kids in their own CGs. The app shows which kids may be ready, based on their grade, but never moves anyone by itself.

1. The leader sees what will happen: the new class, and the CG the kid will leave.
2. They enter the graduation date, which starts as today. They can choose a new CG straight away, or leave it for later. A kid without one appears in the list to follow up.
3. When they confirm, the app saves the graduation, ends the kid's CG membership on that date and changes the class, or sets the status to "graduated to AOG" after Voltage. Attendance, courses and past CGs are kept.

If the kid leads a CG, the app says so first, because that CG will need a new leader.

## Who sees what

| Signed in as | Sees |
|---|---|
| CG Leader or tandem | Their own CG |
| Coach | The CGs they coach |
| Team Leader or Pastor | The CGs of every Coach under them |
| Anyone with the `admin` role | Everyone |

The server must apply these limits to every page and form, not only hide links.

## Languages

People can switch between English and Bahasa Indonesia.

- All text on the pages comes from one list per language, so a page is written once.
- The Sheet stores a fixed code, such as `sponsor_to_be`, and the app shows it as "Sponsor-to-be" or "Calon Sponsor". Records stay the same when someone switches or a name changes.
- Names, notes and other things people type are not translated.

This comes before the new pages, because adding it later means changing every page again.

## Sign-in: to decide

Leaders use personal Gmail accounts. Google only tells the app a Gmail user's address when the app runs as that person, and then that person needs access to the Sheet itself. They could open it and see every kid's details and address, so the limits above would protect nothing.

To keep the Sheet private, the app has to run as the Sheet's owner. It then needs another way to learn who is using it:

| Option | What leaders do | Sheet stays private? | Setup for each church |
|---|---|---|---|
| Google sign-in only (now) | Nothing extra | **No** | One script |
| Google sign-in and an emailed code | Enter a code about every 30 days | Yes | One script |
| Google sign-in through a second small script | Click Continue about every 30 days | Yes | Two scripts |

The last two rely on Google's [temporary key](https://developers.google.com/apps-script/reference/base/session) for each visitor, which changes every 30 days. Either one has to be tested on Google with two Gmail accounts before other models are built on it. For emailed codes, a Gmail owner can send to [100 recipients a day](https://developers.google.com/apps-script/guides/services/quotas).

For a shared account, the app can't tell who made a change. Each one should have a named person responsible for it, never the `admin` role, and a new password when someone leaves.

## Build order

1. Sign-in, tested with two Gmail accounts
2. Switching between English and Bahasa Indonesia
3. `Address`, `Guardian` and `Person`
4. `ConnectGroup` and `GroupMembership`, with moving a kid, changing a leader and the Graduate button
5. Limits on who sees what, tested before any real records are added
6. `CourseRecord`, `Meeting` and `Attendance`, then the position rules that depend on them
7. `Ministry` and `MinistryMembership`
8. Later: graduating several kids at once from the list, moving every kid's grade up each school year, and position history

`Attendance` will grow fastest. 500 kids at 50 meetings a year is up to 25,000 rows a year, and the app reads a whole tab at a time, so its speed has to be tested with a few years of made-up data.
