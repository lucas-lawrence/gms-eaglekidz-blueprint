# How Eaglekidz is organised

The words and rules of the ministry that the app has to follow. The [data model](data-model.md) shows how they are stored.

## Positions

Each position also needs everything above it in the table. The same rules apply to kids and ministers.

| Order | Position | What it needs |
|---|---|---|
| 1 | Simpatisan | |
| 2 | Member | Passed MSJ 1, attended CG at least 8 times, then received a NIJ |
| 3 | Sponsor-to-be | Unofficial |
| 4 | Sponsor | Passed CGT 1 |
| 5 | CG Leader (CGL) | Passed CGT 2 |
| 6 | Coach | Should pass CGT 3, but some Coaches haven't taken it yet. Can lead several CG Leaders. |
| 7 | Team Leader (TL) | Can lead several Coaches |
| 8 | Pastor | Leads the Team Leaders, or the Coaches directly |

- **NIJ** (Nomor Induk Jemaat) is the church membership ID.
- A kid can reach any position up to Coach. **Team Leaders and Pastors are always ministers.** Otherwise, being a kid or a minister is separate from the position.
- A smaller church can skip a layer. For example, the Pastor can lead the Coaches directly, with no Team Leader.

## Leadership Development Program (LDP) and baptism

LDP is the MSJ and CGT courses, and serving in a ministry.

| Step | Who can take it |
|---|---|
| MSJ 1 (My Spiritual Journey) | Anyone aged 10 and a half or older |
| MSJ 2, MSJ 3, MSJ 4 | No rule given yet |
| CGT 1 (CG Training) | People who have a NIJ |
| CGT 2, CGT 3 | No rule given yet |
| Joining a ministry | People who passed MSJ 1 |
| Water baptism | Anyone aged 12 or older. The date is optional. |
| Holy Spirit baptism | No rule given yet |

Because Member needs MSJ 1, a kid younger than 10 and a half is always a Simpatisan.

### Ministries

- The app starts with Singer, Host, Multi Media, Service Production, Dance, Usher and Musician, for kids and ministers, and **Preacher** and **SIC** (Service in Charge), for ministers only.
- Each local church can add its own, rename them, or turn off the ones it doesn't have.
- One person can be in several.

## Discipleship

| Position | Follows up |
|---|---|
| Sponsor | Simpatisan and Members |
| CG Leader | Simpatisan, Members and Sponsors |
| Coach | Their CG Leaders |

Following the same pattern, a Team Leader follows up their Coaches, and the Pastor follows up the Team Leaders, or the Coaches directly.

## Connect Groups

- Every kid belongs to one **Connect Group (CG)**, and can move to another one.
- Nobody can be in more than one CG, except ministers and anyone who is a Coach or above.
- A CG has one or two leaders, and never none. They can be kids or ministers, and they can change.
- A kid who leads a CG only attends their own CG.
- A minister can support the leader as the **tandem**. This is optional.
- A CG usually meets at the same place, which can be a kid's home.
- Each CG is for one class, such as Voltage.
- Each CG has a code. In Singapore, Voltage Kids 01 is `KV01`, and people call it **CG KV01**. Allstars uses `KA` and Super Trooper uses `KS`.
- Each local church decides its own codes, such as `KV C01`, and can change them at any time. The first code of each class is `firstGroupCodes` in `src/config/church.js`. After that, new numbers follow the newest CG in the class.
- The leader has to be a CG Leader or above, and the coach a Coach or above.
- When no one else is available, a Coach can lead a CG too, even one they coach.
- A healthy CG **multiplies**, so it becomes two, within 2 years. After 2 years without multiplying it counts as unhealthy. The time starts again each time it multiplies.
- A usual CG has 1 CG Leader, 2 Sponsors and about 4 members. At **10 people**, a Sponsor should be ready to lead, so its CG Leader, Coach and Team Leader are asked if it can multiply. This is not a strict rule: the two CGs can be 5 and 5, 6 and 6 or 7 and 7. The CG still counts as healthy.
- **Running months** are counted from the last time a CG multiplied, or from its start date if it hasn't yet.
- A CG can meet online.
- The **follow-up ratio** is how many Members and Simpatisan there are for each Sponsor or Sponsor-to-be, such as 1 : 3.

## Kids and ministers who leave

Keep them in the app and set their status to **Left**, with the date and a reason if you know it: they moved to another church, moved to another city or country, stopped coming, or something else. They leave their CG on that date. If they are its only leader, or coach a CG, choose someone else there first.

Their courses, NIJ and past CGs stay. They no longer count as active, and the People list only shows them when you search, or choose **No longer in Eaglekidz**. Set them back to Active if they return, and add them to a CG again.

## Classes

A kid's class normally follows their school grade, or their age before school. There are exceptions, so a class **never changes by itself**. A leader moves the kid up when they are ready.

| Class | Usually for |
|---|---|
| Little Eagle | Pre-school, or age 1 to 3 |
| Allstars | Kindergarten |
| Super Trooper | Grade 1 to 3 |
| Voltage | Grade 4 to 7 |

Classes and positions are separate. A kid in Voltage can be a Simpatisan or a CG Leader.

A minister usually serves in one class too. They can still join, lead or coach a CG of another class.

### Graduating

- A Coach or above graduates a kid to the next class: Little Eagle, Allstars, Super Trooper, then Voltage.
- After Voltage, a kid graduates to the youth group, **AOG** (Army of God). A kid who stays after Grade 7 remains in Voltage until then.
- Graduating takes the kid out of their current CG, because that CG belongs to their old class.
- A CG Leader can keep leading as a minister, hand over to someone else, or stay a kid for longer and graduate later.

## Words in English and Bahasa Indonesia

The app will be in both languages. These names are agreed so far:

| English | Bahasa Indonesia |
|---|---|
| Simpatisan (not translated for now) | Simpatisan |
| Sponsor-to-be | Calon Sponsor (also called Caspon) |
| Multiplication (a CG becomes two) | Multiplikasi |
| People (kids and ministers) | Jemaat |
| Minister | Kakak |
| Ministry, such as Usher | Pelayanan |
| Church membership ID | NIJ (Nomor Induk Jemaat) |

## Who can use the app

- Only leaders get access, one by one, when they need it. Some accounts are shared.
- A Coach sees only their own CGs. They can change those CGs and the people in them, and can start a new one.
- A Coach also sees kids without a CG, without their guardians, NIJ, LDP and notes, and can add them to their own CGs.
- A Team Leader or Pastor has the CGs of every Coach under them.
- A CG Leader or tandem sees their own CG, with the kids' addresses, but not guardians, NIJs, LDP or notes. They can't change anything.
- On the home page, a CG Leader also sees which kids in their own CG can take MSJ 1 or CGT 1, become a Sponsor or be baptised. A tandem doesn't.
- Anyone with the `admin` role sees everyone, whatever their position.
