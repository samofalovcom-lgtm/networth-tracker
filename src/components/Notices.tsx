import type { MergePlan } from '../lib/catalog'
import { plural } from '../lib/groups'
import { Icon } from './Icon'

export function MigrationNotice() {
  return (
    <div className="notice warnbox span-12" role="note">
      <b>Чтобы сохранять свои категории и теги, обновите базу данных.</b> В Supabase откройте SQL Editor, вставьте и выполните:
      <pre>{`alter table public.accounts add column if not exists tags text[] not null default '{}';
alter table public.user_settings add column if not exists catalog jsonb not null default '{}'::jsonb;
notify pgrst, 'reload schema';`}</pre>
      Затем обновите эту страницу. До этого категории хранятся только в этом браузере.
    </div>
  )
}

/** Older data: several accounts inside one bank. Offer to fold them into one place with one sum. */
export function MergeNotice({ plan, onMerge }: { plan: MergePlan; onMerge: () => void }) {
  if (!plan.keep.length) return null
  const folded = plan.remove.length
  return (
    <div className="notice infobox span-12" role="note">
      <div>
        <b>Остались данные старого формата: счета внутри банков.</b> Их можно объединить: одно место — одна сумма
        (по каждому банку отдельно деньги и долги, разные валюты остаются отдельными строками).
        {folded > 0 && <> Получится {plural(plan.keep.length)}, {folded} {folded === 1 ? 'запись сольётся' : 'записей сольются'} с ними.</>}
      </div>
      <button className="primary" onClick={onMerge}><Icon name="layers" />Объединить в места</button>
    </div>
  )
}
