"""Запуск четырёх кабинетов с общей локальной базой для демонстрации."""

import argparse
import csv
import io
import os
from datetime import date, timedelta
from http.server import ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Event, Thread


ROOT = Path(__file__).resolve().parents[1]
RUNTIME = ROOT / 'runtime' / 'jury-demo'
ACCESS = 'Новые_учётки_для_жюри.txt'
ROLES = {
    'student': ('Ученик', 19421, 'school'),
    'teacher': ('Учитель', 19423, 'school'),
    'director': ('Директор', 19424, 'school'),
    'ministry': ('Министерство', 19422, 'ministry'),
}
SCHOOL = 'Школа открытий'
STUDENT = 'Алексей Демонстрационный'
TEACHER = 'Анна Демонстрационная'
CLASS = '8А'


def configure(runtime):
    for key in list(os.environ):
        if key.startswith('MAKS_'):
            del os.environ[key]
    os.environ['MAKS_DB_PATH'] = str(runtime / 'demo.sqlite3')
    os.environ['MAKS_VAULT_KEY_FILE'] = str(runtime / 'vault.key')
    sys.path.insert(0, str(ROOT / 'backend'))


def roster(rows):
    output = io.StringIO()
    writer = csv.writer(output, delimiter=';', lineterminator='\n')
    writer.writerow(('ФИО', 'Роль', 'Класс'))
    writer.writerows(rows)
    return output.getvalue()


def seed(runtime):
    from cryptography.fernet import Fernet

    configure(runtime)
    (runtime / 'vault.key').write_bytes(Fernet.generate_key())
    from repository import repository

    _, director_code = repository.bootstrap_director([SCHOOL, 'Лицей инициатив'])
    _, ministry_code = repository.bootstrap_ministry()
    access = {
        'director': {'role': 'director', 'code': director_code},
        'ministry': {'role': 'ministry', 'code': ministry_code},
    }
    director, director_token = repository.login(access['director'])
    _, ministry_token = repository.login(access['ministry'])
    organization = next(
        row for row in director['admin']['organizations'] if row['name'] == SCHOOL
    )

    def package(title, rows, *, send=False):
        result = repository.ministry_import(ministry_token, {
            'directorId': director['userId'],
            'organizationId': organization['id'],
            'title': title,
            'csv': roster(rows),
            'instructions': 'Передайте каждому участнику его персональный код.',
        })
        fields = {'packageId': result['packageId']}
        accounts = repository.package_action(ministry_token, fields, 'open')['rows']
        if send:
            repository.package_action(ministry_token, fields, 'send')
        return fields, accounts

    first_package, accounts = package('Доступ к платформе · 8А', [
        (TEACHER, 'учитель', ''),
        ('Михаил Учебный', 'учитель', ''),
        (STUDENT, 'ученик', CLASS),
        ('Мария Примерная', 'ученик', CLASS),
        ('Илья Учебный', 'ученик', CLASS),
        ('Ева Учебная', 'ученик', CLASS),
        ('Полина Примерная', 'ученик', CLASS),
    ], send=True)
    repository.package_action(director_token, first_package, 'open')
    repository.package_action(director_token, first_package, 'distribute')
    package('Новые участники · 9Б', [
        ('Виктория Примерная', 'ученик', '9Б'),
        ('Иван Учебный', 'ученик', '9Б'),
    ], send=True)
    package('Подготовка доступа · 7А', [
        ('Кира Демонстрационная', 'ученик', '7А'),
    ])

    for role, name in (('student', STUDENT), ('teacher', TEACHER)):
        row = next(row for row in accounts if row['name'] == name)
        access[role] = {'role': role, 'name': name, 'code': row['code']}
    teacher, teacher_token = repository.login(access['teacher'])
    student, student_token = repository.login(access['student'])

    def commit(token, **changes):
        revision = repository.get_snapshot(token)['revision']
        repository.apply_changes(token, revision, changes)

    def profile(state, token, **fields):
        user = next(row for row in state['db']['users'] if row['id'] == state['userId'])
        commit(token, users=[{**user, **fields}])

    profile(teacher, teacher_token, avatar='preset:moon',
            subjects=['Математика', 'Физика', 'Биология', 'История'])
    profile(student, student_token, avatar='preset:orbit')

    tasks = [
        ('План комнаты: масштаб и площадь', 'Математика', 30, 'approved', ''),
        ('Энергия школьного дня', 'Физика', 25, 'approved', ''),
        ('Живая карта школьного двора', 'Биология', 35, 'approved', ''),
        ('История места, где мы учимся', 'История', 30, 'approved', ''),
        ('Проценты: сравниваем предложения', 'Математика', 25, 'approved', ''),
        ('Школьная выставка: подготовка материалов', 'История', 25, 'rejected', 'revision'),
        ('Плотность вещества: измерения', 'Физика', 20, 'rejected', 'rejected'),
        ('Вероятность: школьная лотерея', 'Математика', 35, 'pending', ''),
        ('Исследование света', 'Физика', 30, '', ''),
        ('Пробное наблюдение за погодой', 'Биология', 15, '', ''),
    ]
    for index, (title, subject, points, status, outcome) in enumerate(tasks, 1):
        task_id = f'jury-task-{index}'
        commit(teacher_token, tasks=[{
            'id': task_id, 'title': title, 'subject': subject, 'points': points,
            'description': 'Исследуйте задачу, подготовьте ответ и объясните ход решения.',
            'instructions': 'Запишите выводы. При необходимости приложите фотографию.',
            'deadline': (date.today() + timedelta(days=14 + index)).isoformat(),
            'targetType': 'class', 'target': CLASS,
        }])
        if not status:
            continue
        submission = {
            'id': f'jury-submission-{index}', 'taskId': task_id,
            'userId': student['userId'], 'photos': [], 'status': 'pending',
            'review': 'Сравнил два варианта решения, записал расчёты и сформулировал вывод.',
        }
        commit(student_token, submissions=[submission])
        if status != 'pending':
            comment = 'Вывод обоснован, решение принято.'
            if outcome == 'revision':
                comment = 'Добавьте пояснения и укажите источники.'
            if outcome == 'rejected':
                comment = 'Представленные измерения относятся к другой задаче.'
            commit(teacher_token, submissions=[{
                **submission, 'status': status, 'reviewOutcome': outcome,
                'teacherComment': comment,
            }])
    repository.task_update(teacher_token, {'taskId': 'jury-task-10', 'archived': True})
    commit(student_token, exchanges=[{
        'id': 'jury-exchange', 'userId': student['userId'], 'teacherId': teacher['userId'],
        'subject': 'Математика', 'cost': 30, 'status': 'pending',
    }])
    for token in (ministry_token, director_token, teacher_token, student_token):
        repository.logout(token)

    (runtime / 'Новые_участники.csv').write_text(roster([
        ('Никита Примерный', 'ученик', CLASS),
        ('Елена Учебная', 'учитель', ''),
    ]), encoding='utf-8-sig')
    lines = [
        'МАКСимальный Уровень — учётки для показа жюри',
        'Запустите start-jury-demo.cmd в папке проекта.',
        'Для каждой роли используйте свой адрес. Имена и данные вымышлены.',
        '',
    ]
    for role, (label, port, _) in ROLES.items():
        fields = access[role]
        lines.extend((label, f'http://127.0.0.1:{port}/'))
        if 'name' in fields:
            lines.append(f'ФИО: {fields["name"]}')
        lines.extend((f'Код: {fields["code"]}', ''))
    (runtime / ACCESS).write_text('\n'.join(lines), encoding='utf-8-sig')


def prepare():
    RUNTIME.parent.mkdir(parents=True, exist_ok=True)
    if not RUNTIME.exists():
        with TemporaryDirectory(dir=RUNTIME.parent, prefix='jury-') as staging:
            data = Path(staging) / 'data'
            data.mkdir()
            subprocess.run([sys.executable, __file__, '--initialize', str(data)], check=True)
            if not RUNTIME.exists():
                data.rename(RUNTIME)
    for name in ('demo.sqlite3', 'vault.key', ACCESS, 'Новые_участники.csv'):
        if not (RUNTIME / name).is_file():
            raise SystemExit(f'В демонстрационной папке отсутствует файл {name}: {RUNTIME}')


def serve():
    configure(RUNTIME)
    from server import Handler

    servers = []
    workers = []
    try:
        for label, port, site in ROLES.values():
            try:
                server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
            except OSError as error:
                raise SystemExit(f'Не удалось запустить кабинет «{label}» на порту {port}: {error}')
            server.site = site
            servers.append(server)
        for server in servers:
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            workers.append(worker)
        for label, port, _ in ROLES.values():
            print(f'{label} — http://127.0.0.1:{port}/', flush=True)
        print('Для остановки нажмите Ctrl+C.', flush=True)
        stop = Event()
        while not stop.wait(1):
            pass
    except KeyboardInterrupt:
        pass
    finally:
        for server in servers[:len(workers)]:
            server.shutdown()
        for server in servers:
            server.server_close()
        for worker in workers:
            worker.join()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepare-only', action='store_true', help='создать базу и коды без запуска')
    parser.add_argument('--initialize', type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.initialize:
        seed(args.initialize)
        return
    prepare()
    print(f'Коды входа: {RUNTIME / ACCESS}', flush=True)
    if not args.prepare_only:
        serve()


if __name__ == '__main__':
    main()
