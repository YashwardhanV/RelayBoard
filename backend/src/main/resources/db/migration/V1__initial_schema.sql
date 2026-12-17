create table sync_counter (
    id smallint primary key,
    value bigint not null
);
insert into sync_counter(id, value) values (1, 0);

create table workspaces (
    id uuid primary key,
    name varchar(200) not null,
    created_at timestamptz not null
);

create table workspace_memberships (
    id bigserial primary key,
    username varchar(100) not null,
    workspace_id uuid not null references workspaces(id),
    role varchar(20) not null,
    constraint uk_membership_user_workspace unique (username, workspace_id)
);

create table tasks (
    id uuid primary key,
    workspace_id uuid not null references workspaces(id),
    title varchar(200) not null,
    description varchar(4000) not null,
    status varchar(30) not null,
    version bigint not null default 0,
    sync_sequence bigint not null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    deleted_at timestamptz null
);
create index idx_tasks_workspace_sequence on tasks(workspace_id, sync_sequence);

create table processed_mutations (
    id bigserial primary key,
    username varchar(100) not null,
    client_id varchar(100) not null,
    mutation_id uuid not null,
    result_json jsonb null,
    created_at timestamptz not null,
    completed_at timestamptz null,
    constraint uk_processed_mutation unique(username, client_id, mutation_id)
);
