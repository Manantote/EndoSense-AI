"""Only run against a disposable CI Postgres with the stub auth schema."""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from time import monotonic, sleep
from uuid import uuid4

import psycopg
from psycopg.types.json import Jsonb


def connect():
    if os.getenv('PGHOST') != '127.0.0.1':
        raise RuntimeError('Local disposable PostgreSQL only')
    return psycopg.connect(options='-c statement_timeout=10000')


def login(conn, uid):
    conn.execute("set local role authenticated")
    conn.execute("select set_config('request.jwt.claim.sub', %s, true)", (str(uid),))


def parity():
    fixtures = json.loads(Path(__file__).with_name('validation_parity_fixtures.json').read_text())
    with connect() as db:
        uid = uuid4()
        db.execute('insert into auth.users(id) values (%s)', (uid,))
        login(db, uid)
        for group in ('valid', 'invalid'):
            for case in fixtures[group]:
                table = ('onboarding_drafts' if case.get('draft') else 'questionnaires')
                sql = ('insert into public.onboarding_drafts(answers, skipped_question_ids) values (%s,%s)'
                       if table == 'onboarding_drafts' else
                       "insert into public.questionnaires(version, answers, skipped_question_ids) values ('v1',%s,%s)")
                try:
                    with db.transaction(force_rollback=True):
                        db.execute(sql, (Jsonb(case['answers']), case['skipped']))
                except psycopg.errors.CheckViolation:
                    if group == 'valid':
                        raise AssertionError(case['name'])
                else:
                    assert group == 'valid', case['name']
        db.rollback()
        print('PostgreSQL parity:', len(fixtures['valid']) + len(fixtures['invalid']))


SAVE = "insert into onboarding_drafts(current_step) values ('basic') returning updated_at"
COMPLETE = """select public.complete_onboarding(
    %s, '1234567890123456', 'Test', p_age_years=>26::smallint,
    p_timezone=>'UTC', p_goal_preference=>'tracking',
    p_answers=>'{"menarche_age_years":13}'::jsonb, p_terms_privacy_accepted=>true,
    p_expected_updated_at=>%s)"""


def attempt(conn, uid, sql, args=()):
    try:
        with conn.transaction():
            login(conn, uid)
            return conn.execute(sql, args).fetchone()[0]
    except psycopg.Error as exc:
        return exc.sqlstate


def race(mode):
    uid = uuid4()
    with connect() as monitor, connect() as first, connect() as second, ThreadPoolExecutor(1) as pool:
        monitor.autocommit = True
        monitor.execute("insert into auth.users(id) values (%s)", (uid,))
        rev = None
        if mode != 'late insert':
            with first.transaction():
                login(first, uid)
                rev = first.execute(SAVE).fetchone()[0]
            assert attempt(second, uid, COMPLETE, ('initial-test', None)) == 'PT409'
        with first.transaction():
            login(first, uid)
            if mode == 'edit wins':
                latest = first.execute("update onboarding_drafts set current_step='review' returning updated_at").fetchone()[0]
                assert latest != rev
            else:
                assert not first.execute(COMPLETE, ('initial-test', rev)).fetchone()[0]['replayed']
            if mode == 'late insert':
                assert attempt(second, uid, SAVE) == 'PT409'
            else:
                key = 'other-test' if mode == 'different keys' else 'initial-test'
                pending = pool.submit(attempt, second, uid, COMPLETE, (key, rev))
                # Observe actual contention before committing the first transaction.
                deadline = monotonic() + 5
                while not monitor.execute("select %s = any(pg_blocking_pids(%s))",
                                          (first.info.backend_pid, second.info.backend_pid)).fetchone()[0]:
                    assert monotonic() < deadline and not pending.done(), mode
                    sleep(.01)
        if mode == 'edit wins':
            assert pending.result() == 'PT409'
            assert monitor.execute('select updated_at from onboarding_drafts where user_id=%s', (uid,)).fetchone()[0] == latest
            assert not attempt(second, uid, COMPLETE, ('initial-test', latest))['replayed']
        elif mode == 'different keys':
            assert pending.result() == '23505'
        elif mode == 'retry':
            assert pending.result()['replayed']
        for table, count in [('onboarding_submissions', 1), ('questionnaires', 1), ('onboarding_drafts', 0)]:
            assert monitor.execute(f'select count(*) from public.{table} where user_id=%s', (uid,)).fetchone()[0] == count
        print(mode, 'passed')


if __name__ == '__main__':
    parity()
    for scenario in ('edit wins', 'late insert', 'retry', 'different keys'):
        race(scenario)
