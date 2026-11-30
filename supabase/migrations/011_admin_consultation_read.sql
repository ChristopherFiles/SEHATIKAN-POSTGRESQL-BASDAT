drop policy if exists "Admins read AI conversations" on public.ai_conversations;
create policy "Admins read AI conversations" on public.ai_conversations
  for select to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin');

drop policy if exists "Admins read AI messages" on public.ai_messages;
create policy "Admins read AI messages" on public.ai_messages
  for select to authenticated
  using ((auth.jwt()->'app_metadata'->>'role') = 'admin');

grant select on public.ai_conversations, public.ai_messages to authenticated;

notify pgrst, 'reload schema';
