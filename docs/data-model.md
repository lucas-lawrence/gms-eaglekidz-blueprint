# Planned data model

> **`Person`, `Guardianship`, `Address`, `ConnectGroup`, `GroupMembership`, `Graduation`, `School`, `Ministry`, `MinistryMembership` and `Multiplication` are built. The rest is a proposal.** The [database diagram](erd.md) shows what exists now. Read [How Eaglekidz is organised](ministry.md) first for the terms.

```mermaid
erDiagram
    ADDRESS |o--o{ PERSON : "home of"
    ADDRESS |o--o{ CONNECT_GROUP : "usual meeting place of"
    SCHOOL |o--o{ PERSON : "attended by"
    PERSON ||--o{ GUARDIANSHIP : "is looked after through"
    PERSON ||--o{ GUARDIANSHIP : "is the guardian in"
    PERSON |o--o{ PERSON : "follows up"
    PERSON |o--o{ CONNECT_GROUP : coaches
    PERSON ||--o{ GROUP_MEMBERSHIP : has
    CONNECT_GROUP ||--o{ GROUP_MEMBERSHIP : has
    CONNECT_GROUP ||--o{ MULTIPLICATION : has
    CONNECT_GROUP ||--o{ MEETING : holds
    MEETING ||--o{ ATTENDANCE : has
    PERSON ||--o{ ATTENDANCE : has
    PERSON ||--o{ GRADUATION : has
    PERSON ||--o{ MINISTRY_MEMBERSHIP : has
    MINISTRY ||--o{ MINISTRY_MEMBERSHIP : has
    PERSON |o--o{ USER : "signs in as"
```

## Models

| Model | One row is | Columns |
|---|---|---|
| `Person` | A kid, a minister or another adult, such as a parent | See the next table |
| `Guardianship` | One guardian of one kid | kid, guardian, relationship, main guardian (yes or no) |
| `Address` | A place: a home, the church, the church office or another place | See below |
| `School` | A school | name, notes |
| `ConnectGroup` | A CG | code, class, coach, usual meeting place, online or not, meeting day and time, start date, active, notes |
| `Multiplication` | One time a CG became two | CG, new CG (empty for old dates), date |
| `GroupMembership` | One person's time in one CG | person, CG, role (member, leader or tandem), start date, end date |
| `Meeting` | One CG meeting | CG, date, address if it wasn't the usual place |
| `Attendance` | One person who came to a meeting | meeting, person |
| `Graduation` | One move to the next class | person, old class, new class or AOG, date, who recorded it |
| `Ministry` | A ministry people can join | name, ministers only (yes or no), active |
| `MinistryMembership` | One person in one ministry | person, ministry |
| `User` | Someone who can sign in | the person they are, which decides what they see |

### Person

| Column | Notes |
|---|---|
| Full name | Required |
| Type | Kid, minister or other adult. Being a guardian is not a type, because a minister can be one too. |
| Date of birth | Required for kids, because several rules depend on it |
| Gender | |
| WhatsApp number | Optional, because young kids may not have one. Required for a main guardian. |
| Email | For kids and ministers, and optional. It fills in the form when an admin gives them access. Signing in uses the email on their `User`, so changing this one never changes who can get in. |
| In Eaglekidz since | Only for ministers, and optional |
| Address | Points to `Address` |
| School, grade | Optional. The school points to `School`, so kids from the same one can be found. The grade is saved with the day it was right, and moves up by itself when the school's year starts. |
| Class | Little Eagle to Voltage. For a kid, it is suggested from the grade when they are added, then only changed by a leader. For a minister, it is the class they serve in, and optional. |
| Position | From Simpatisan to Pastor |
| NIJ | Text, can't repeat, and empty until they receive it |
| Water baptised, and the date | The date is optional |
| Holy Spirit baptised | Yes or no |
| MSJ 1 to 4, CGT 1 to 3 | Yes or no for each course |
| Followed up by | Points to another `Person`. For a Coach or Team Leader, this is who leads them. Not used for a CG Leader, whose CG already has a coach. |
| Status | Active, graduated to AOG, or left, with the date it changed. Someone who left can have a reason: another church, moved away, inactive or other. |
| Notes | |

### Address

- **The area is enough.** Not everyone shares their full address, so the app only needs the area, region, street or postal code.
- **Areas are written one way.** For Singapore, the app knows the areas, such as Toa Payoh, and fills in the region: North, North-East, East, West or Central.
- **Floor and unit** have their own columns and are shown as `#05-123`.
- **Latitude and longitude** are saved for a future map. They are the middle of the area, or an exact point if someone pastes one. They come from Singapore's open data, because Google only allows its own coordinates to be kept for 30 days.
- Church addresses don't belong to a person, so they are under "Church places" on the Connect Groups page.

**Worked out, not stored:** age, current CG, a CG's running months and health, and number of CG meetings attended. They are always up to date this way.

## Why it works this way

- **One model for everyone.** A kid can lead a CG or coach, and may become a minister later. A minister can also be a parent. Each person has one record, so a phone number is corrected in one place.
- **A guardian is a person linked to a kid.** The relationship is on the link, because someone can be one kid's mother and another kid's aunt. A parent who isn't a minister only needs a name and a WhatsApp number.
- **Lists show kids and ministers first.** Other adults come last in the People list, and never count as members. The list can show the kids of one class, ministers, or parents and guardians. A minister who is a parent is in both.
- **Memberships have dates.** When a kid moves or a leader changes, the app ends the old row and starts a new one. Nothing is overwritten, so past groups and leaders stay visible.
- **A school is typed by name.** The app finds the one that is already there, even with other capitals or punctuation, and adds it if it is new. In Singapore it suggests the official names. See [Countries](guides/countries.md). Two entries for the same school can be merged.
- **Guardians and addresses are shared.** Siblings link to the same ones. A CG that meets at a kid's home points to the same address, so it is corrected in one place.
- **The coach is set on the CG.** The CG stays with its Coach when its leader changes. In a small church, this can be a Team Leader or the Pastor.
- **A position is saved, not worked out from the CGs.** A Coach without a CG is still a Coach. The CGs only show whose groups they are.
- **Above that, following up is the chain of leaders.** A Coach can be followed up by a Team Leader or straight by the Pastor, so no layer is required.
- **Following up can differ from leading.** A Member can be followed up by a Sponsor instead of their CG leader.
- **Each course is a yes or no on the person.** Nobody needs the dates, and leaders can turn them on in one form.
- **Ministries are a list, not a column.** Each local church can change its own, and one person can be in several. Leaving a ministry removes the row, so past ones are not kept.
- **The app suggests, a leader decides.** When someone meets every requirement, the app shows that they are ready for the next position. It never changes the position by itself.

- **Grades are counted, not changed.** The app adds the school years that have started since the day the grade was right. Nothing in the Sheet changes in January, so no grade can move up twice or be forgotten. Nursery 1 leads to Nursery 2, Kindergarten 1, Kindergarten 2 and Primary 1. Kindergarten 3 also leads to Primary 1. Pre-school lasts several years, so it stays until someone changes it.
- **A class doesn't follow the grade.** When the grade moves up, the kid shows as ready to graduate, and a leader decides.

## Rules the app must check

For guardians: a kid has exactly one main guardian, can't be their own guardian, and can't have the same guardian twice. Other adults have no class, position, CG or courses.

1. A kid below Coach has only one current CG. A kid without one is allowed for a short time, but shown in a list to follow up.
2. An open CG has one or two current leaders and at most one current tandem. The tandem is a minister.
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

**Rules 6 to 11 are not checked for now.** The form only mentions what MSJ 1, CGT 1 and ministries usually need. Otherwise, people who already hold a position but have incomplete old records could not be added.

## The Graduate button

It is on a kid's page, for Coaches and above. A Coach can only graduate kids in their own CGs. The app shows which kids may be ready, based on their grade, but never moves anyone by itself.

1. The leader sees what will happen: the new class, and the CG the kid will leave.
2. They enter the graduation date, which starts as today. They can choose a new CG straight away, or leave it for later. A kid without one appears in the list to follow up.
3. When they confirm, the app saves the graduation, ends the kid's CG membership on that date and changes the class, or sets the status to "graduated to AOG" after Voltage. Attendance, courses and past CGs are kept.

A kid who leads a CG has three ways to go on:

- **They keep leading.** In the next class nothing else changes. If they go to AOG, they become a minister and stay active.
- **They hand over.** The new leader is chosen in the same form. The same goes for a kid who coaches.
- **They wait.** They stay a kid and keep leading, and are simply not graduated yet.

To graduate several kids at once, tick them in the list. Kids whose grade is usual for the next class come first.

## Who sees what

| Signed in as | Sees | Changes |
|---|---|---|
| CG Leader or tandem | Their own CG and where the kids live, without guardians, NIJs, LDP and notes. A CG Leader also sees who in it is ready for the next step | Nothing |
| Coach | The CGs they coach, the people in them and their parents | The same, for people in a lower position |
| Team Leader or Pastor | The CGs of every Coach under them, and those Coaches | The same, for people in a lower position |
| Anyone with the `admin` role | Everyone | Everything |

An admin links each account to a person. What that person leads or coaches now decides the rest, so access follows as soon as a CG changes hands. The rules are in `src/config/access.js`, and the server applies them to every page and form.

- **Nobody can raise themselves.** People change only those in a lower position, and can only give a position below their own.
- **A new kid needs a CG,** unless an admin adds them. Otherwise the Coach could not see the kid they just added.
- **Kids without a CG** are visible to every Coach and above, without guardians, NIJ, LDP and notes. A Coach can only add them to a CG they coach, and sees the rest once the kid has joined.
- **A kid who moves to another Coach's CG** disappears from the first Coach's list.

## Languages

People can switch between English and Bahasa Indonesia.

- All text on the pages comes from one list per language, so a page is written once.
- The Sheet stores a fixed code, such as `sponsor_to_be`, and the app shows it as "Sponsor-to-be" or "Calon Sponsor". Records stay the same when someone switches or a name changes.
- Names, notes and other things people type are not translated.

This comes before the new pages, because adding it later means changing every page again.

## Sign-in

Leaders use personal Gmail accounts, and sign in with a code sent to their email. The Sheet stays private to its owner, so the limits above can't be avoided by opening it. See [Users and access](guides/users-and-access.md) for how it works.

For a shared account, the app can't tell who made a change. Each one should have a named person responsible for it, and never the `admin` role.

## Build order

1. Sign-in with an emailed code (done in v0.1.0)
2. Switching between English and Bahasa Indonesia (built)
3. `Address`, `Person` and `Guardianship` (built)
4. `ConnectGroup` and `GroupMembership`, with moving a kid and changing a leader (built), then the Graduate button, for one kid or several (built)
5. Limits on who sees what (built)
6. The LDP section, with the MSJ and CGT courses and `Ministry` (built)
7. Later, if needed: the position rules. `Meeting` and `Attendance` are not needed for now, so the rule of 8 CG meetings waits for them.
8. A dashboard on the home page (first version built), based on the dashboard of the first blueprint. It has the people by position, the follow-up ratio, who can take MSJ 1 or CGT 1, become a Sponsor or be baptised, what to follow up, and birthdays. It can show one CG, Coach ("Coach Kim") or Team Leader ("TL Kim"), and a Team Leader's view has the CGs of every Coach under them. These titles are only used here, not on the People pages. It also shows which CGs are healthy, because they started or multiplied less than 2 years ago (`multiplyWithinMonths` in `src/config/church.js`), and which have 10 people or more and may be ready to multiply (`multiplyAtPeople`).
9. Later: position history

`Attendance` will grow fastest. 500 kids at 50 meetings a year is up to 25,000 rows a year, and the app reads a whole tab at a time, so its speed has to be tested with a few years of made-up data.
