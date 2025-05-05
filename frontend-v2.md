## Frontend v2 

So with this new rewrite, we are going to try to stick to some practices to make sure we maintain organized, uniform, secure, and fast code.

We will go from backend to frontend:

1. [Database](#database)
2. [Fetching and Mutations](#fetching)
3. [File structure and conventions](#fileStructure)
4. [Types](#typeStuff)
5. [Authentication](#authentication)

## <a name="database"></a> Database

Starting with our database schema, we are using Drizzle ORM. This is the source of truth for the structure of our database. The docs for Drizzle can be found [here](https://orm.drizzle.team/docs/overview). We are using Drizzle becuase:

1. Easy to read and manage database schema, relations, and structure. [Jump to section](#drizzleSchema).
2. Single database source of truth for entire application, (rather than Supabase being separately managed than this GitHub repo). [Jump to section](#sourceOfTruth)
3. Automatically generated and updated types for typesafety. [Jump to section](#dbTypes)

Additionally, we are using Supabase as our PostgreSQL database provider, S3 storage, and [Authentication](#authentication). When developing, you should always start with using the local. Once we setup our Supabase staging, you can then operate from that, however that is to be implemented right now. You work off local with the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). First login, then link the project, then run `supabase db reset` and you are good to go. Since the repo is our database source of truth, local development is easy. If you run into issues with the Supabase cli, as they can most definitely happen, refer to the db troubleshooting part of this guide [here](#dbTrouble).

#### <a name="drizzleSchema"></a> Schema and relations

We create schema files and relation files that export tables and relations. We will use the naming convention `{item}-schema.ts`, and `{item}-relations.ts`. Since we are writing these in typescript, we will use camel case naming like: `{pluralTableName}Table` and `{pluralTableName}Relations`. For example `usersTable` and `usersRelations`, or `agentBehaviorLimitsTable`. Inside the `{item}-schema.ts` files, you create a JSON object representing the columns of the table, to understand these, read the docs or ask AI, but the naming conventions we will use are simple. The property name (what we will access in our JS code), will be the camelcase version of the column name, the name of the column will be lowercase with underscores to represent spaces, so for example, a column representing the stripe customer id would be represented as `stripeCustomerId: text("stripe_customer_id")`.

Also, when you create a new `{item}-schema.ts` or `{item}-relation.ts` file, make sure that you add it to the `schema.ts` file in the `/db` folder. If you created a new `{item}-schema.ts` file, you also have to add it to the `drizzle.config.ts` file, you don't have to do this for relation files.

If you don't know about them, read about the way Drizzle does relations on their docs, but I feel the best way to show is through example, so briefly:

Consider users and agents, a user can have many agents. So we define `user-schema.ts`, `user-relations.ts`, `agent-schema.ts`, and `agent-relations.ts`. The simplified files are as follows:

```javascript
// user-schema.ts
export const usersTable = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  fullName: text("full_name").notNull(),
  // ...
})
```

```javascript
// user-relations.ts
export const usersTableRelations = relations(usersTable, ({ many }) => ({
  agents: many(agentsTable),
  //  ...
}))
```

```javascript
// agent-schema.ts
export const agentsTable = pgTable("agent_data", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  //  ...
})
```

```javascript
// agent-relations.ts
export const agentsTableRelations = relations(agentsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [agentsTable.userId],
    references: [usersTable.id],
  }),
}))
```

Using this syntax allows us to query the tables extremely easily, for example, get a user's information with all of their agents can be done like this:

```javascript
const user = await db.query.usersTable.findFirst({
  where: eq(usersTable.id, passedInUserId),
  with: {
    agents: true,
  },
})
```

---

#### <a name="sourceOfTruth"></a> Single source of truth (reflecting changes in Supabase)

Note that the process outlined here will change once we launch, that process is far more time consuming and involved. Hopefully, we will not be frequently making database changes once we have launched. The process is different because we now have to make sure that we don't lose any data along the way, save backups, and write up and down migration files. That sucks when you make large changes, so we skip that for now.

When you make changes to a drizzle schema, you have to let your local database know of these changes.

> Note that when you make changes to any `{item}-relation.ts` files, you do not need to do this process, relations are totally internal to drizzle and will not make any changes to our database.

As you iterate and make smaller changes, repeat steps 1-3. When you complete a feature, and are sure of the integrity of the schema, run step 4. You could run it on every change, but it will wipe your local db, so I prefer to wait until I complete a feature.

1. Make changes to any `{item}-schema.ts` file.
2. Run `npx drizzle-kit generate` inside your terminal in `/frontend`
3. Run `supabase migration up`

   1. If this command fails, run `supabase db reset` (this will wipe stored data)

4. If all is good, integrate your drizzle changes into the large drizzle migration file `{someTimestamp}_init_drizzle.sql`. We do this to keep our migration history clean for now as we are frequently making changes. We will stop this practice at some point as it is good to have a migration history, but it is a headache when there are hundreds of migrations, so for now, do this:
   1. Take for example, adding a row to the users table, your generated SQL will look something like this:
      ```sql
      ALTER TABLE "users" ADD COLUMN "new_column" text DEFAULT 'default_text' NOT NULL;--> statement-breakpoint
      --> You may ignore the "-->" statement-breakpoint` comments, those are just common practice for generated SQL.
      ```
   2. You want to go to the `{someTimestamp}_init_drizzle.sql` file and integrate that change, so our users table from the previous example would go from this:
      ```sql
      CREATE TABLE "users" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "full_name" text NOT NULL
       );
      ```
      To this:
      ```sql
      CREATE TABLE "users" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "new_column" text DEFAULT 'default_text' NOT NULL,
          "full_name" text NOT NULL
       );
      ```
      If you do not know how to write SQL, just give AI your generated migration files, and the `{someTimestamp}_init_drizzle.sql` file, and tell it to integrate the new changes into the init file so that you can delete the new generated files.
   3. Once that has been done, you run `supabase db reset` to reset your local migration history so that you can repeat the process for your next feature. This will NOT push changes up to production or staging, it is all contained on your local database instance.

##### RLS and PostgreSQL functions

If you added a new table with drizzle, make sure to write the proper RLS rules for this, if you need help, hit me up and I can write them for you. Once written, add them to the `{someTimestamp}_supabase_rls.sql` file, and run `supabase db reset` to apply them.

For functions, it is the same idea, except you add them to the `{someTimestamp}_supabase_features.sql`.

##### Pushing the changes to Supabase

Right now, we are doing it very quick and dirty to save time, and since we are all working on local, we can get away with never doing this until our launch. Note that this process is NOT at all proper or good practice. If you want to push changes to our prod db, you do this:

1. First run `supabase migration list`. This will list all migration files present on your local and the production db.
2. Remove all the production migrations with `supabase migration repair --status reverted {list of migrations separated by space}`
3. Then run `supabase db reset --linked`
4. Then run `supabase db push`
5. Sometimes it can be weird, and you have to do steps 1-3 a couple times.

Once again though, this doesn't need to be done frequently, and we can honestly just do it once right before launch. If the local db works, our production one will as well.

---

#### <a name="dbTypes"></a> Database typesafety

For ALL of our database types, we will NEVER manually generate types. Absolutely never. Drizzle creates them for us, and whenever we make a change to our database, drizzle updates them everywhere. Of course read the docs if you want to know more, but as stressed in the [Types section](#appTypes), always use inferred types until you can't. So for example:

```
const getUser = () => {/* ... */ }: User // Don't do this
const getUser = () => {/* ... */ } // let ts infer the return type
```

Obviously for things like component and function props, you have to give types, so lets say a component takes a user as a prop.
We would create a `User` type by inferring it from the `user-schema.ts` exported table with `InferSelectModel<typeof {table}>`:

```ts
// types.ts
import { InferSelectModel } from "drizzle-orm"
import { usersTable } from "./user-schema.ts"

// do this
export type User = InferSelectModel<typeof usersTable>

// not this
export type User = {
  id: string
  //  ...
}
```

The new type `User` will always update whenever we change `usersTable` in `user-schema.ts`.

##### JSONb columns

When creating a column with any type of JSON column type, make sure to add `.$type<{type}>` to the column definition, for example:

```ts
export const agentBehaviorLimitsTable = pgTable("agent_behavior_limits", {
  //  ...
  likeFrequency: jsonb("like_frequency").$type<{
    min: number
    max: number
  }>(),
  //  ...
})
```

As stated in the [Types section](#appTypes), do not do a one off specification how I did there, instead import a type like `AgentFrequency`.

##### Types with relations

Unfortunately drizzle does not have a native way to create types while including relations. To demonstrate the need for this functionality, consider this:

```ts
const getUserInfo = async (userId: string) => {
  // error simulation for diversity in return type
  if (error) {
    return { data: null, error: "error" }
  }
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
    with: {
      agents: true,
    },
  })
  return { data: user, error: null }
}
// notice that it includes a relation
const Component1 = () => {
  const user = await getUserInfo()
  return <Component2 user={user} />
}

//	how do we create the type for UserInfo.
const Component2 = ({ user }: { user: UserInfo }) => {
  //  ...
}
```

We can create the type two ways, and we will always use the second way, but I include the first way just to demonstrate that it is possible

```
// not wrong, but worse way
type UserInfo = InferSelectModel<typeof usersTable> & {
	agents: InferSelectModel<typeof agentsTable>[]
}
// better way
type UserInfo = NonNullable<Awaited<ReturnType<typeof getUserInfo>>["data"]>
```

The second way will make it so that if we change what relations getUserInfo includes, the type will update, the first way is hardcoding our types, which we are trying to avoid as much as we can.

> tldr; Always use inferred and generated types with Drizzle, there is no reason to manually write types for our database tables.

## <a name="fetching"></a> Fetching and Mutations

First, almost all database operations should happen through a fetch or mutation on the front end. This is because we get full typescript support when we do this with Drizzle. Our go api does not have access to the types of our database, so we have to manually keep track of these things. Our go api acts as a gateway to our other services, like eliza and the scraper, so it should only ever be concerned with that. Now of course sometimes, like when starting an agent, we will have to query the database from our go api, but we should not be making the go api responsible for creating or updating agents. A simplified example for how the backend logic of updating an agent should go is:

```ts
// in frontend repo: updateAgent.ts
const updateAgent = (data, id) => {
	// do checks to make sure user is logged in and they own agent
    const isRunning = await fetch(AGENT_STATUS_ENDPOINT(id)) // go api, since we need to interact directly with agent

    if (isRunning) { await fetch(AGENT_STOP_ENDPOINT(id)) // go api, since we need to interact directly with agent

    await db.update(agentsTable, data) // direct update from frontend

    if (isRunning) { await fetch(AGENT_START_ENDPOINT(id)) // start agent again, go api now has updated data
}
```

We should do it how we do above, rather than having the go api handle everything, because if we have to change anything about how we store agent data, the ts linter will tell us that function has to be changed, because the shape of data it gets has changed.

#### Fetching data

We are going to try to always fetch from the server (on frontend, but in server component), this is not always possible, but whenever we can, we will do this. We fetch from our top level server components and then pass that data into a context or the lower level components. Additionally, we will use react `Suspense` components for our loading UI. Here is an example of the pattern where we need user data inside a client component.

```ts
// bad way
const ServerComponent = () => {
  return <ClientComponent />
}
const ClientComponent = () => {
  const [user, setUser] = useState(null)
  useEffect(async () => {
    user = await fetch("route/to/get/user")
    setUser(user)
  }, [])
  if (!user) {
    return <LoadingUI />
  }
  return <FullComponent />
}
// good way
const ServerComponent = () => {
  user = await fetch("route/to/get/user")
  return (
    <Suspense fallback={<LoadingUI />}>
      <ClientComponent />
    </Suspense>
  )
}
const ClientComponent = ({ user }: { user: UserInfo }) => {
  return <FullComponent />
}
```

This obviously isn't always applicable, but whenever it is, we should always do the fetching like this.

To fetch data from our database, we will make helper functions, refer to the [File structure section](#fileStructure) to see where to put them. But we will create a function like the `getUserInfo` function mentioned earlier. If you are querying data from the database, ALWAYS USE DRIZZLE. Any external sources, just use a typical fetch

#### Helper function and route return format

Always return data in the `{ data: nullable, error: nullable }` format, where if an error occurs `data` is null, and then you read the `error`. When calling the function destructure it like `{ data, error } = await function()`, and then check `if (!data)`.

#### Fetching with client

Since from the client, we cannot directly call a helper function that accesses our database, we have to create a `route.ts` file to fetch for us. It will just be a simple wrapper. For example a route to get a users information with a query parameter:

```
// get/user/info/route.ts
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get("userId")
    const user = await getUserInfo(userId)

    return NextResponse.json(user)
    // will return as { data, error }
  } catch (error) {
    return NextResponse.json({ data: null, error: errorMessage })
  }
}
```

The `route.ts` should just a be a simple wrapper that will call a helper function.

#### Mutations

For mutations, whenever it is only going to affect the database, we will just create a server action. Read the [Next.js docs on server actions](https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations) if you don't know what these are. Only use them when we are changing data on our database, when we are interacting with the agent-api, we will just make the fetch requests directly to the agent-api, which brings me to

#### Requesting the agent-api

This is simple, nothing is changed, we just have to use a wrapper fetch. `fetchWithAuthServer()` if you are fetching from a server component, or `route.ts`, as well as `fetchWithAuthClient()` if fetching with the client. These functions are identical to a normal `fetch()`, they just add a bearer token header.

It can be easy to want to do data fetching from a server action, but don't do this, although it is extra work, when you want to fetch data from the client, make a `route.ts` file that just is a wrapper for a helper function.

## <a name="fileStructure"></a> File structure and conventions

> This only pertains to the Frontend repo

Files are named as:

1. Component files are named lowercase with dashes as spaces: `dashboard-overview.tsx`
2. Helper function files are camelcase with no spaces: `getUserInfo.ts`

Constant variables should be all capital, with underscores for spaces: `AGENT_TIMEOUT_LIMIT`

The folder structure is as follows:

- `/app` directory for routing.
- `/components` for universal components and shadcn only (for example a custom input, but not a menu that will be displayed on a single page.
- `/features` this is for page specific components, organized by conceptual group, so for example, the agent section of the stripe subscription page would be in `/features/stripe/subscription-page/agent-section.tsx
- `/context` for all context provider components, (note all provider components must expose a `useProviderName` hook.
- `/content` for docs markdown and things like that
- `/supabase` generated Supabase folder.
  - `/migrations` all SQL migration files
- `/db` for all drizzle schema and relation files.
  - `/schema` will contain all schema and relation files in pairs:
    - `/user`
      - `user-schema.ts`
      - `user-relations.ts`
    - `/agent`
      - `agent-schema.ts`
      - `agent-relations.ts`
- `/schemas` zod schemas for easy validation on client and server
- `/constants`
  - `/types` - obvious
  - `/objects` - this is for values, so like the default values for agent behavior settings.
- `/fetches` This is where the helper functions to fetch will live. The subfolders will be organized by conceptual group:
  - `/agents` things like getting agent status, or recent analytics
  - `/user` things like `getUserInfo()`
- `/mutations` Server actions, and helper functions that are changing data, or calling the agent-api to change data, same organization as the `fetches` route.
- `/hooks` self explanatory
- `/lib` This is like a catch-all for things that otherwise can't be organized
  - `/utils` Simple utility functions that may be called from more than once place.
  - `/...` again, catch all.

### Conventions

Obviously this is very case by case, but we should try to follow these conventions when applicable:

#### Asynchronous components

Virtually all asynchronous components should have a loading skeleton, and the exported component should be the suspense wrapper:

```tsx
// this one is exported and used
export const AsyncComponent = async (props: {prop1, prop2}) => {
  return (<Suspense fallback={<AsyncComponentSkeleton />}>
      <AsyncComponentInner {...props} />
  </Suspense>)
}

// this is the real component that handles all logic and such
const AsyncComponentInner = async ({prop1, prop2}) => {
  return ...
}
```

#### Component props

Props should not be spread out, so for example, if a component needs the users plan as a prop, and its parent has the entire user object, the components prop should be `user`, not `plan`. Again, this leads to better typescript support and better readability if the component will use many properties from the user object.

```tsx
// bad
interface ComponentProps {
	plan: string
    allowedAgents: number
    email: string
}

export const component = async ({plan, allowedAgents, email}: ComponentProps) => {
  return ...
}

// good
export const component = async ({user}: {user: UserInfo}) => {
  return ...
}
```

#### Tailwind colors

Simple, 99% of the time, do not use any tailwind colors, like `text-gray-600`, instead use `text-muted-foreground`. If the existing tailwind config does not have a color you need, just add it and name it appropriately. We are going to use tailwind-v4 going forwards, and so it is very easy to add a color, just add a css variable to `tailwind.css`. We do this so that we can have a dark and light mode.

#### Fetching for components that need lots of data

**Do not create wrappers**. Take for example the overview page, it needs 1. recent actions for a user's agents, 2. user information, 3. users agents. 2 and 3 are provided by `getUserInfo()`, and 1 will be provided by `getUserRecentActions()`. The fetching should happen like this:

```tsx
// top level component
export default async function page() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return <SomeErrorBoundary />
  }
  return ...
}

// for recent-actions.tsx
export default async function RecentActions() {
  const { data, error } = await getUserRecentActions()
  if (error || !data) {
    return <SomeErrorBoundary />
  }
  return ...
}
```

Note how no wrappers are used, and how since we don't use any wrapper, if we hit an error boundary, we can easily trace where it came from, and how the only check we need to do if `if(!data || error)`.

#### Locating functionality for components

When a component needs functionality, it is either:

1. Specific to that component
2. Reusable functionality

If the functionality is specific to that component, the functions should be written in that component. The only time this shouldn't apply, is if the functionality is so complex and long that it becomes unreadable, then it can be extracted to a helper file, but it should only be extracted to 1 file that mirrors the name of the component, so if `agent-card.tsx` needs the functionality, the file should be `agent-card-functions.ts`. Do not write a hook, unless the situation truly warrants it. Lets say you want to display loading UI while a function completes, use state on the component and make the function call async:

```tsx
import { fn } from "..."
const Component = () => {
  const [isLoading, setIsLoading] = useState(null)

  const handleFn = async () => {
    setIsLoading(true)
    await fn()
    setIsLoading(false)
  }
}
```

#### Function returns

Any time we have a function that can error or have something go wrong, it should return data in the format `{data: null | Data, error: null | string}`. This should be done so that we can import all functions, and trust that we can check if they executed properly with `if(!data || error)`. If there was an error, we know that we can display it with `error`, since it will be string representing the error. Additionally, we get full inferred typesafety with this approach.

## <a name="typeStuff"></a> Types

We need to always try to infer types, so when creating types for the props of a component, use the return type of the function it will be expecting rather than manually creating the type. If all of our helper functions follow the return convention of `{ data, error }`, you can create any type like: `type TypeName = NonNullable<Awaited<ReturnType<typeof helperFunction>>["data"]>`. This will make our lives so so so much easier as far as deploying to Vercel, since we want no typing errors. It is crucial that we make all functions return like that, and that we make sure that `data` can only be the valid type or `null`, not `undefined` and `null`.

To infer a row in our database, do this: `InferSelectModel<typeof tableName>`.

Obviously this is not comprehensive, but the idea is that manually creating a type is the absolute last resort. Always try to infer it from something.

## <a name="authentication"></a> Authentication

To get the users information and state you can either:

1. Use Supabase's client's `auth.getUser()` function
2. Use `getUserInfo()`

Supabase's `auth.getUser()` is faster, but the only information you get from it is if the user is logged in, and their id. If you need any other information about the user, like their email verification state, or their agents, or anything like that, use `getUserInfo()`. Also note that `getUserInfo()` cannot be called from the client. Instead, use `getUserInfoClient()`.

```ts
// example of auth.createClient()
const supabase = await createClient() // only need to await if you import the server version
const { data, error } = await supabase.auth.getUser()
```

If you only need the users id, then use `auth.getUser()` it is faster than `getUserInfo()`, and can be called from the server or client as long as you import the right `createClient()`

Our middleware will be handling all redirects and access control, but we still should protect it on the route and helper function level. So, when creating a helper function, if you are accessing any kind of protected data (which 99% of the time you will be), then check the user. Lets say you are getting the running state of a users agents:

```ts
export const getUserAgentState = async (agentId: string) => {
  const supabase = await createClient()
  const { data, error } = supabase.auth.getUser() // using auth.getUser() b/c we just need userId

  if (!data.user) {
    return { data: null, error: "No user authenticated" }
  }

  const agent = await db.query.agentsTable.findFirst({
    where: and(
      eq(agentsTable.id, agentId),
      eq(agentsTable.userId, data.user.id)
    ),
    // check user id to make sure they own the agent
  })
  if (!agent) {
    return { data: null, error: "No agent found" }
  }
}
```

Notice the check to make sure the person calling the function is authenticated, as well as making sure they own the agent. We should be doing this in all mutations and helper functions for added security.

## Troubleshooting

Will write soon
