import json
import sqlite3
import tempfile
import threading
import unittest
import http.cookiejar
from datetime import date, timedelta
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener, urlopen

from server import (
    BookNotFoundError,
    CatalogHandler,
    RequestError,
    build_books_csv,
    build_ollama_payload,
    build_students_csv,
    delete_book,
    delete_student,
    get_books,
    get_catalog_stats,
    get_available_books,
    get_loans,
    get_staff,
    get_student,
    get_students,
    initialize_database,
    normalize_book,
    normalize_student,
    save_book,
    save_student,
    register_loan,
    return_loan,
    save_staff,
    authenticate_staff,
    reset_staff_password,
)


class BookValidationTests(unittest.TestCase):
    def test_requires_title_and_accepts_optional_fields(self):
        with self.assertRaisesRegex(RequestError, "título"):
            normalize_book({"tombo": "T-1"})

        book = normalize_book({"title": "  A biblioteca  ", "tombo": " T-1 "})

        self.assertEqual(book["title"], "A biblioteca")
        self.assertEqual(book["tombo"], "T-1")
        self.assertEqual(book["status"], "available")
        self.assertEqual(book["author"], "")

    def test_rejects_long_values_unknown_fields_and_invalid_status(self):
        with self.assertRaisesRegex(RequestError, "300 caracteres"):
            normalize_book({"title": "x" * 301})
        with self.assertRaisesRegex(RequestError, "não reconhecidos"):
            normalize_book({"title": "Livro", "unexpected": "field"})
        with self.assertRaisesRegex(RequestError, "situação válida"):
            normalize_book({"title": "Livro", "status": "lost"})
        with self.assertRaisesRegex(RequestError, "secondary_responsibility"):
            normalize_book({"title": "Livro", "secondary_responsibility": "x" * 301})


class CatalogStorageTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.database_path = Path(self.tempdir.name) / "catalog.db"
        initialize_database(self.database_path)

    def tearDown(self):
        self.tempdir.cleanup()

    def test_creates_searches_updates_and_deletes_book(self):
        created = save_book(
            {
                "tombo": "B-001",
                "title": "O livro das árvores",
                "author": "Ana Exemplo",
                "secondary_responsibility": "Tradução de Joana",
                "edition": "2. edição",
                "publication_place": "São Paulo",
                "publisher": "Editora Exemplo",
                "publication_year": "2024",
                "physical_description": "250 páginas : ilustrações ; 23 cm",
                "isbn": "9780000000001",
                "cdd": "800",
                "cdu": "82",
                "subject": "Literatura; árvores",
                "location": "Estante 2",
                "status": "available",
            },
            self.database_path,
        )

        self.assertEqual(created["title"], "O livro das árvores")
        self.assertTrue(created["id"])
        self.assertEqual(created["secondary_responsibility"], "Tradução de Joana")
        self.assertEqual(created["publication_place"], "São Paulo")
        self.assertEqual(created["subject"], "Literatura; árvores")
        self.assertEqual(len(get_books("Ana Exemplo", self.database_path)), 1)
        self.assertEqual(len(get_books("9780000000001", self.database_path)), 1)
        self.assertEqual(len(get_books("árvores", self.database_path)), 1)
        self.assertEqual(
            get_catalog_stats(self.database_path),
            {"total": 1, "available": 1, "loaned": 0},
        )

        updated = save_book(
            {
                "title": "O livro das árvores - edição revisada",
                "edition": "3. edição",
                "publication_year": "2025",
                "status": "loaned",
            },
            self.database_path,
            created["id"],
        )
        self.assertEqual(updated["title"], "O livro das árvores - edição revisada")
        self.assertEqual(updated["edition"], "3. edição")
        self.assertEqual(updated["publication_year"], "2025")
        self.assertEqual(updated["subject"], "")
        self.assertEqual(updated["status"], "loaned")
        self.assertEqual(get_catalog_stats(self.database_path)["loaned"], 1)

        delete_book(created["id"], self.database_path)
        self.assertEqual(get_books(database_path=self.database_path), [])

    def test_registers_and_returns_a_loan(self):
        book = save_book(
            {"tombo": "EMP-001", "title": "Livro emprestável"},
            self.database_path,
        )
        student = save_student(
            {"name": "Aluno Emprestado", "code": "EMP-ALUNO"},
            self.database_path,
        )

        loan = register_loan(
            {
                "livro_id": book["id"],
                "aluno_id": student["id"],
                "data_emprestimo": "2026-12-14",
                "data_entrega": "2026-12-21",
            },
            self.database_path,
        )

        self.assertEqual(loan["book_title"], "Livro emprestável")
        self.assertEqual(loan["student_name"], "Aluno Emprestado")
        self.assertEqual(loan["status"], "active")
        self.assertEqual(len(get_loans(self.database_path)), 1)
        self.assertEqual(get_available_books(self.database_path), [])

        returned = return_loan(loan["id"], self.database_path)
        self.assertEqual(returned["status"], "returned")
        self.assertTrue(returned["return_date"])
        self.assertEqual(get_available_books(self.database_path)[0]["id"], book["id"])

    def test_tombo_must_be_unique(self):
        save_book(
            {"tombo": "B-002", "title": "Primeiro livro"},
            self.database_path,
        )
        with self.assertRaisesRegex(RequestError, "número de tombo"):
            save_book(
                {"tombo": "B-002", "title": "Outro livro"},
                self.database_path,
            )

    def test_update_and_delete_report_missing_records(self):
        with self.assertRaises(BookNotFoundError):
            save_book(
                {"title": "Livro inexistente"},
                self.database_path,
                "f" * 32,
            )
        with self.assertRaises(BookNotFoundError):
            delete_book("f" * 32, self.database_path)

    def test_search_treats_wildcards_as_literal_characters(self):
        save_book(
            {"title": "100% de leitura"},
            self.database_path,
        )
        self.assertEqual(len(get_books("%", self.database_path)), 1)

    def test_search_ignores_accents_and_case(self):
        save_book({"title": "A Árvore Generosa"}, self.database_path)
        self.assertEqual(len(get_books("arvore generosa", self.database_path)), 1)

    def test_exports_catalog_to_csv_without_losing_utf8_values(self):
        save_book(
            {
                "tombo": "CSV-001",
                "title": "A árvore",
                "author": "João",
                "secondary_responsibility": "Organização de Maria",
                "edition": "2. edição",
                "publication_place": "Belém",
                "publisher": "Editora Local",
                "publication_year": "2023",
                "physical_description": "120 páginas",
                "isbn": "9780000000099",
                "subject": "Leitura",
                "location": "Estante Única",
            },
            self.database_path,
        )

        csv_bytes = build_books_csv(self.database_path)
        csv_text = csv_bytes.decode("utf-8-sig")

        self.assertIn("Tombo,Titulo,Autor", csv_text)
        self.assertIn("CSV-001,A árvore,João", csv_text)
        self.assertIn("Organização de Maria,2. edição,Belém,Editora Local,2023,120 páginas", csv_text)
        self.assertIn("Leitura,Estante Única", csv_text)
        self.assertIn("Estante Única", csv_text)

    def test_initialization_migrates_existing_book_table(self):
        legacy_path = Path(self.tempdir.name) / "legacy.db"
        connection = sqlite3.connect(legacy_path)
        try:
            connection.execute(
                """
                CREATE TABLE books (
                    id TEXT PRIMARY KEY,
                    tombo TEXT UNIQUE,
                    title TEXT NOT NULL,
                    author TEXT NOT NULL DEFAULT '',
                    isbn TEXT NOT NULL DEFAULT '',
                    cdd TEXT NOT NULL DEFAULT '',
                    cdu TEXT NOT NULL DEFAULT '',
                    location TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'available',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            connection.execute(
                """
                INSERT INTO books (
                    id, tombo, title, created_at, updated_at
                ) VALUES ('legacy-id', 'OLD-1', 'Livro antigo', 'now', 'now')
                """
            )
            connection.commit()
        finally:
            connection.close()

        initialize_database(legacy_path)
        migrated_book = get_books("Livro antigo", legacy_path)[0]

        self.assertEqual(migrated_book["title"], "Livro antigo")
        self.assertEqual(migrated_book["secondary_responsibility"], "")
        self.assertEqual(migrated_book["subject"], "")

    def test_initialization_migrates_student_and_staff_address_columns(self):
        legacy_path = Path(self.tempdir.name) / "legacy-addresses.db"
        connection = sqlite3.connect(legacy_path)
        try:
            connection.execute(
                """
                CREATE TABLE students (
                    id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT UNIQUE,
                    classroom TEXT NOT NULL DEFAULT '', shift TEXT NOT NULL DEFAULT '',
                    guardian TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE staff (
                    id TEXT PRIMARY KEY, name TEXT NOT NULL, registration TEXT UNIQUE,
                    address TEXT NOT NULL DEFAULT '', position TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
                )
                """
            )
            connection.execute(
                """
                INSERT INTO students (id, name, created_at, updated_at)
                VALUES ('student-old', 'Aluno antigo', 'now', 'now')
                """
            )
            connection.execute(
                """
                INSERT INTO staff (id, name, address, created_at, updated_at)
                VALUES ('staff-old', 'Servidor antigo', 'Endereço legado', 'now', 'now')
                """
            )
            connection.commit()
        finally:
            connection.close()

        initialize_database(legacy_path)

        connection = sqlite3.connect(legacy_path)
        try:
            student_columns = {
                row[1] for row in connection.execute("PRAGMA table_info(students)")
            }
            staff_columns = {
                row[1] for row in connection.execute("PRAGMA table_info(staff)")
            }
            old_staff_address = connection.execute(
                "SELECT address FROM staff WHERE id = 'staff-old'"
            ).fetchone()[0]
        finally:
            connection.close()

        address_columns = {"street", "house_number", "postal_code", "neighborhood"}
        self.assertTrue(address_columns.issubset(student_columns))
        self.assertTrue(address_columns.issubset(staff_columns))
        self.assertIn("phone", staff_columns)
        self.assertEqual(old_staff_address, "Endereço legado")


class StudentValidationTests(unittest.TestCase):
    def test_requires_name_and_accepts_optional_fields(self):
        with self.assertRaisesRegex(RequestError, "nome completo"):
            normalize_student({"name": "  "})

        student = normalize_student({"name": "  Ana Exemplo  ", "code": " A-1 "})

        self.assertEqual(student["name"], "Ana Exemplo")
        self.assertEqual(student["code"], "A-1")
        self.assertEqual(student["shift"], "")
        self.assertEqual(student["contact"], "")

    def test_normalizes_address_and_rejects_invalid_postal_code(self):
        student = normalize_student(
            {
                "name": "Ana Exemplo",
                "street": " Rua das Flores ",
                "house_number": "12",
                "postal_code": "12345678",
                "neighborhood": "Centro",
            }
        )

        self.assertEqual(student["street"], "Rua das Flores")
        self.assertEqual(student["postal_code"], "12345-678")
        with self.assertRaisesRegex(RequestError, "CEP válido"):
            normalize_student({"name": "Ana", "postal_code": "abc123456"})
        with self.assertRaisesRegex(RequestError, "8 dígitos"):
            normalize_student({"name": "Ana", "postal_code": "12345"})

    def test_rejects_long_values_unknown_fields_and_invalid_shift(self):
        with self.assertRaisesRegex(RequestError, "200 caracteres"):
            normalize_student({"name": "x" * 201})
        with self.assertRaisesRegex(RequestError, "não reconhecidos"):
            normalize_student({"name": "Ana", "unexpected": "field"})
        with self.assertRaisesRegex(RequestError, "turno válido"):
            normalize_student({"name": "Ana", "shift": "Madrugada"})


class StaffStorageTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.database_path = Path(self.tempdir.name) / "staff.db"
        initialize_database(self.database_path)

    def tearDown(self):
        self.tempdir.cleanup()

    def test_creates_searches_and_updates_staff(self):
        staff = save_staff(
            {
                "name": "Maria Servidora",
                "registration": "SERV-001",
                "cpf": "93541134780",
                "password": "Biblio@25",
                "address": "Rua da Biblioteca",
                "position": "Bibliotecária",
                "phone": "(92) 99999-0000",
            },
            self.database_path,
        )
        self.assertEqual(staff["registration"], "SERV-001")
        self.assertEqual(staff["phone"], "(92) 99999-0000")
        self.assertEqual(len(get_staff("bibliotec", self.database_path)), 1)

        updated = save_staff(
            {"name": "Maria Silva", "registration": "SERV-001", "position": "Coordenadora"},
            self.database_path,
            staff["id"],
        )
        self.assertEqual(updated["name"], "Maria Silva")
        self.assertEqual(updated["cpf"], "93541134780")
        authenticated = authenticate_staff(
            "93541134780", "Biblio@25", self.database_path
        )
        self.assertEqual(authenticated["id"], staff["id"])

        updated_credentials = save_staff(
            {
                "name": "Maria Silva",
                "registration": "SERV-001",
                "cpf": "11144477735",
                "password": "Nova@12",
                "position": "Coordenadora",
            },
            self.database_path,
            staff["id"],
        )
        self.assertEqual(updated_credentials["cpf"], "11144477735")
        authenticate_staff("11144477735", "Nova@12", self.database_path)

        reset_staff_password(
            "11144477735",
            "SERV-001",
            "Reset!45",
            self.database_path,
        )
        authenticate_staff("11144477735", "Reset!45", self.database_path)

    def test_saves_structured_address_and_keeps_legacy_address(self):
        staff = save_staff(
            {
                "name": "João Servidor",
                "registration": "SERV-002",
                "cpf": "11144477735",
                "password": "Bibli@34",
                "street": "Rua Central",
                "house_number": "45",
                "postal_code": "12345678",
                "neighborhood": "Centro",
                "position": "Auxiliar",
            },
            self.database_path,
        )

        self.assertEqual(staff["street"], "Rua Central")
        self.assertEqual(staff["postal_code"], "12345-678")
        self.assertEqual(staff["address"], "Rua Central, 45, Centro, 12345-678")

        legacy_staff = save_staff(
            {
                "name": "Maria Servidora",
                "registration": "SERV-003",
                "cpf": "52998224725",
                "password": "Senha#12",
                "address": "Endereço legado",
            },
            self.database_path,
        )
        self.assertEqual(legacy_staff["address"], "Endereço legado")


class StudentStorageTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.database_path = Path(self.tempdir.name) / "students.db"
        initialize_database(self.database_path)

    def tearDown(self):
        self.tempdir.cleanup()

    def test_creates_searches_updates_and_deletes_student(self):
        created = save_student(
            {
                "name": "Ana Exemplo",
                "code": "AL-001",
                "classroom": "6º ano A",
                "shift": "Matutino",
                "guardian": "Responsável Exemplo",
                "contact": "contato@example.test",
            },
            self.database_path,
        )

        self.assertEqual(created["name"], "Ana Exemplo")
        self.assertEqual(get_student(created["id"], self.database_path)["contact"], "contato@example.test")
        self.assertEqual(len(get_students("ana exemplo", self.database_path)), 1)
        self.assertEqual(len(get_students("6º ano", self.database_path)), 1)
        self.assertNotIn("contact", get_students(database_path=self.database_path)[0])

        updated = save_student(
            {"name": "Ana Exemplo Silva", "shift": "Integral"},
            self.database_path,
            created["id"],
        )
        self.assertEqual(updated["name"], "Ana Exemplo Silva")
        self.assertEqual(updated["shift"], "Integral")
        self.assertEqual(updated["contact"], "")

        delete_student(created["id"], self.database_path)
        self.assertEqual(get_students(database_path=self.database_path), [])

    def test_student_code_must_be_unique(self):
        save_student({"name": "Primeiro aluno", "code": "AL-002"}, self.database_path)
        with self.assertRaisesRegex(RequestError, "código de matrícula"):
            save_student({"name": "Outro aluno", "code": "AL-002"}, self.database_path)

    def test_saves_and_updates_structured_student_address(self):
        student = save_student(
            {
                "name": "Ana Endereço",
                "street": "Rua do Sol",
                "house_number": "8",
                "postal_code": "87654321",
                "neighborhood": "Jardim",
            },
            self.database_path,
        )
        self.assertEqual(student["postal_code"], "87654-321")
        self.assertEqual(get_student(student["id"], self.database_path)["street"], "Rua do Sol")

        updated = save_student(
            {
                "name": "Ana Endereço",
                "street": "Rua da Lua",
                "house_number": "10",
                "postal_code": "87654-321",
                "neighborhood": "Centro",
            },
            self.database_path,
            student["id"],
        )
        self.assertEqual(updated["street"], "Rua da Lua")
        self.assertEqual(updated["house_number"], "10")

    def test_exports_students_to_csv_without_private_contact(self):
        save_student(
            {
                "name": "Mariana",
                "code": "CSV-AL",
                "classroom": "8º ano",
                "guardian": "Responsável",
                "contact": "contato-privado@example.test",
                "street": "Rua privada",
                "postal_code": "12345678",
            },
            self.database_path,
        )

        csv_bytes = build_students_csv(self.database_path)
        csv_text = csv_bytes.decode("utf-8-sig")

        self.assertIn("Nome,Matricula,Turma", csv_text)
        self.assertIn("Mariana,CSV-AL,8º ano", csv_text)
        self.assertNotIn("contato-privado", csv_text)
        self.assertNotIn("Rua privada", csv_text)
        self.assertNotIn("12345-678", csv_text)


class AssistantClassificationTests(unittest.TestCase):
    def test_payload_requests_only_a_safe_catalog_intent(self):
        payload = build_ollama_payload("Como registro um livro?", "llama3.2")
        instructions = payload["messages"][0]["content"]

        self.assertIn("não crie dados bibliográficos", instructions)
        self.assertEqual(payload["messages"][1]["content"], "Como registro um livro?")
        self.assertEqual(payload["model"], "llama3.2")
        self.assertFalse(payload["stream"])
        self.assertEqual(payload["format"], "json")


class CatalogHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tempdir = tempfile.TemporaryDirectory()
        cls.database_path = Path(cls.tempdir.name) / "http-catalog.db"
        initialize_database(cls.database_path)
        handler = type(
            "TestCatalogHandler",
            (CatalogHandler,),
            {"database_path": cls.database_path},
        )
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base_url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        cls.tempdir.cleanup()

    def setUp(self):
        from server import database_connection

        with database_connection(self.database_path) as connection:
            connection.execute("DELETE FROM chat_handoff_messages")
            connection.execute("DELETE FROM chat_handoffs")
            connection.execute("DELETE FROM loans")
            connection.execute("DELETE FROM books")
            connection.execute("DELETE FROM students")
            connection.execute("DELETE FROM staff")
        save_staff(
            {
                "name": "Servidor de teste",
                "registration": "TEST-SERVER",
                "cpf": "52998224725",
                "password": "Biblio@25",
            },
            self.database_path,
        )
        self.opener = build_opener(
            HTTPCookieProcessor(http.cookiejar.CookieJar())
        )
        login_request = Request(
            f"{self.base_url}/api/auth/login",
            data=json.dumps(
                {"cpf": "52998224725", "password": "Biblio@25"}
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.opener.open(login_request, timeout=3) as response:
            response.read()

    def request_json(self, method, path, payload=None):
        data = None if payload is None else json.dumps(payload).encode("utf-8")
        headers = {} if payload is None else {"Content-Type": "application/json"}
        request = Request(
            f"{self.base_url}{path}",
            data=data,
            headers=headers,
            method=method,
        )
        with self.opener.open(request, timeout=3) as response:
            body = response.read()
            return response.status, json.loads(body) if body else None

    def test_serves_catalog_interface_and_health(self):
        with self.opener.open(self.base_url, timeout=3) as response:
            page = response.read().decode("utf-8")
        self.assertEqual(response.status, 200)
        self.assertIn("Assistente Bibliotecário Virtual", page)
        self.assertIn("book-form", page)
        self.assertIn('name="secondary_responsibility"', page)
        self.assertIn('name="publication_year"', page)
        self.assertIn('name="physical_description"', page)
        self.assertIn('name="subject"', page)
        self.assertIn("student-form", page)
        self.assertIn("staff-form", page)
        self.assertIn('name="street"', page)
        self.assertIn('name="house_number"', page)
        self.assertIn('name="postal_code"', page)
        self.assertIn('name="neighborhood"', page)
        self.assertIn('name="phone"', page)
        self.assertIn("chat-catalog-search-form", page)
        self.assertIn('data-chat-workflow="loan"', page)
        self.assertIn('data-chat-workflow="return"', page)
        self.assertIn("Devolver livro", page)
        self.assertNotIn("Como registrar?", page)
        self.assertIn("staff-handoffs-list", page)
        self.assertNotIn("Quais campos preencher?", page)
        self.assertIn("chat-workflow-actions", page)
        self.assertIn("Exportar acervo", page)
        self.assertIn("Exportar alunos", page)
        self.assertIn("logout-button", page)

        with patch("server.ollama_status", return_value="ready"):
            _, health = self.request_json("GET", "/api/health")
        self.assertEqual(health, {"catalog": "ready", "classifier": "ready"})

    def test_staff_can_register_from_login_page_and_login_with_credentials(self):
        register_opener = build_opener(
            HTTPCookieProcessor(http.cookiejar.CookieJar())
        )
        register_request = Request(
            f"{self.base_url}/api/auth/register",
            data=json.dumps(
                {
                    "name": "Novo Servidor",
                    "registration": "SERV-NEW-1",
                    "cpf": "93541134780",
                    "password": "Nova@12",
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with register_opener.open(register_request, timeout=3) as response:
            result = json.loads(response.read())
        self.assertEqual(response.status, 201)
        self.assertEqual(result["staff"]["cpf"], "93541134780")

        login_request = Request(
            f"{self.base_url}/api/auth/login",
            data=json.dumps(
                {"cpf": "93541134780", "password": "Nova@12"}
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with register_opener.open(login_request, timeout=3) as response:
            logged = json.loads(response.read())
        self.assertEqual(logged["staff"]["name"], "Novo Servidor")

    def test_administrative_routes_work_without_login_and_student_page_is_assistant_only(self):
        for path in (
            "/api/books",
            "/api/students",
            "/api/staff",
            "/api/emprestimos",
        ):
            with self.subTest(path=path):
                self.request_json("GET", path)

        _, created_book = self.request_json(
            "POST", "/api/books", {"title": "Cadastro sem login"}
        )
        self.assertEqual(created_book["book"]["title"], "Cadastro sem login")

        register_student_request = Request(
            f"{self.base_url}/api/auth/student/register",
            data=json.dumps(
                {
                    "name": "Aluno de teste",
                    "code": "ALUNO-TESTE",
                    "classroom": "1A",
                    "password": "Aluno@12",
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.opener.open(register_student_request, timeout=3) as response:
            response.read()

        with self.opener.open(f"{self.base_url}/aluno", timeout=3) as response:
            student_page = response.read().decode("utf-8")
        self.assertEqual(response.status, 200)
        self.assertIn("student-chat-form", student_page)
        self.assertNotIn("staff-form", student_page)
        self.assertNotIn("Como registrar?", student_page)
        self.assertIn('type="date"', student_page)

    def test_public_student_request_is_forwarded_without_registering_a_loan(self):
        _, student = self.request_json(
            "POST",
            "/api/students",
            {"name": "Aluno solicitante", "code": "AL-SOLICITANTE"},
        )
        _, book = self.request_json(
            "POST",
            "/api/books",
            {"title": "Livro para solicitar", "author": "Autoria de teste"},
        )
        self.request_json(
            "POST",
            "/api/staff",
            {
                "name": "Bibliotecária autorizada",
                "registration": "SERV-AUT-1",
                "cpf": "93541134780",
                "password": "Biblio@25",
                "position": "Bibliotecária",
            },
        )
        _, request_result = self.request_json(
            "POST",
            "/api/chat/solicitacoes",
            {
                "student_code": "AL-SOLICITANTE",
                "request_type": "loan",
                "book_title": book["book"]["title"],
                "loan_date": "2026-12-20",
                "due_date": "2026-12-27",
            },
        )
        self.assertEqual(request_result["handoff"]["status"], "open")
        self.assertIn(
            "Data solicitada: 2026-12-20",
            request_result["handoff"]["messages"][0]["message"],
        )
        _, loans = self.request_json("GET", "/api/emprestimos")
        self.assertEqual(loans["total"], 0)

    def test_public_catalog_omits_staff_only_book_fields(self):
        self.request_json(
            "POST",
            "/api/books",
            {
                "title": "Livro público",
                "author": "Autora pública",
                "isbn": "9780000000000",
                "tombo": "INTERNO-01",
                "location": "Estante restrita",
            },
        )
        _, result = self.request_json(
            "GET",
            f"/api/acervo/publico?{urlencode({'q': 'Autora pública'})}",
        )
        self.assertEqual(result["total"], 1)
        self.assertEqual(result["books"][0]["title"], "Livro público")
        self.assertNotIn("location", result["books"][0])
        self.assertNotIn("tombo", result["books"][0])
        self.assertNotIn("isbn", result["books"][0])

    def test_public_search_finds_loaned_books_by_title_or_author_and_returns_due_date(self):
        _, student = self.request_json(
            "POST",
            "/api/students",
            {"name": "Aluno com empréstimo", "code": "AL-EMPRESTIMO"},
        )
        _, created_book = self.request_json(
            "POST",
            "/api/books",
            {
                "title": "Livro atualmente emprestado",
                "author": "Autora com empréstimo",
                "location": "Estante interna",
            },
        )
        due_date = (date.today() + timedelta(days=14)).isoformat()
        self.request_json(
            "POST",
            "/api/emprestimos",
            {
                "book_id": created_book["book"]["id"],
                "student_id": student["student"]["id"],
                "loan_date": date.today().isoformat(),
                "due_date": due_date,
            },
        )

        _, by_author = self.request_json(
            "GET",
            f"/api/acervo/publico?{urlencode({'q': 'Autora com empréstimo', 'campo': 'autor'})}",
        )
        _, by_title = self.request_json(
            "GET",
            f"/api/acervo/publico?{urlencode({'q': 'Livro atualmente emprestado', 'campo': 'titulo'})}",
        )
        _, author_endpoint = self.request_json(
            "GET",
            f"/api/chat/acervo?{urlencode({'autor': 'Autora com empréstimo'})}",
        )
        _, wrong_search_field = self.request_json(
            "GET",
            f"/api/acervo/publico?{urlencode({'q': 'Autora com empréstimo', 'campo': 'titulo'})}",
        )

        for endpoint, result in (
            ("author", by_author),
            ("title", by_title),
            ("legacy-author", author_endpoint),
        ):
            with self.subTest(endpoint=endpoint):
                self.assertEqual(result["total"], 1)
                book = result["books"][0]
                self.assertEqual(book["title"], "Livro atualmente emprestado")
                self.assertEqual(book["status"], "loaned")
                self.assertEqual(book["due_date"], due_date)
                self.assertNotIn("student_name", book)
                self.assertNotIn("location", book)
        self.assertEqual(wrong_search_field["total"], 0)

    def test_http_exports_csv_files(self):
        self.request_json(
            "POST",
            "/api/books",
            {"tombo": "CSV-HTTP", "title": "Livro exportado"},
        )
        self.request_json(
            "POST",
            "/api/students",
            {
                "name": "Aluno exportado",
                "code": "CSV-ALUNO",
                "contact": "privado@example.test",
            },
        )

        books_request = Request(
            f"{self.base_url}/api/books.csv",
        )
        with self.opener.open(books_request, timeout=3) as response:
            books_csv = response.read().decode("utf-8-sig")
            self.assertEqual(response.headers.get_content_type(), "text/csv")
        self.assertIn("Livro exportado", books_csv)

        students_request = Request(
            f"{self.base_url}/api/students.csv",
        )
        with self.opener.open(students_request, timeout=3) as response:
            students_csv = response.read().decode("utf-8-sig")
        self.assertIn("Aluno exportado", students_csv)
        self.assertNotIn("privado@example.test", students_csv)

    def test_http_book_crud_and_search(self):
        status, created = self.request_json(
            "POST",
            "/api/books",
            {
                "tombo": "HTTP-001",
                "title": "Introdução à leitura",
                "author": "Maria Exemplo",
                "secondary_responsibility": "Organização de Ana",
                "edition": "3. edição",
                "publication_place": "Manaus",
                "publisher": "Editora Escolar",
                "publication_year": "2022",
                "physical_description": "180 páginas",
                "isbn": "9780000000002",
                "cdd": "808",
                "cdu": "82",
                "subject": "Leitura e educação",
                "location": "Estante A",
            },
        )
        self.assertEqual(status, 201)
        book_id = created["book"]["id"]

        _, listing = self.request_json(
            "GET",
            f"/api/books?{urlencode({'q': 'Maria Exemplo'})}",
        )
        self.assertEqual(listing["total"], 1)
        self.assertEqual(listing["books"][0]["id"], book_id)
        self.assertEqual(
            listing["books"][0]["secondary_responsibility"],
            "Organização de Ana",
        )
        self.assertEqual(listing["books"][0]["publication_year"], "2022")
        self.assertEqual(listing["books"][0]["subject"], "Leitura e educação")
        self.assertEqual(listing["stats"]["total"], 1)

        status, updated = self.request_json(
            "PUT",
            f"/api/books/{book_id}",
            {"tombo": "HTTP-001", "title": "Introdução à leitura - revisão"},
        )
        self.assertEqual(status, 200)
        self.assertIn("revisão", updated["book"]["title"])

        status, deleted = self.request_json("DELETE", f"/api/books/{book_id}")
        self.assertEqual(status, 200)
        self.assertTrue(deleted["deleted"])
        _, listing = self.request_json("GET", "/api/books")
        self.assertEqual(listing["total"], 0)

    def test_rejects_missing_title_and_duplicate_tombo(self):
        with self.assertRaises(HTTPError) as missing_title:
            self.request_json("POST", "/api/books", {"author": "Autor"})
        with missing_title.exception as response:
            self.assertEqual(response.code, 400)
            self.assertIn("título", response.read().decode("utf-8"))

        self.request_json(
            "POST", "/api/books", {"tombo": "DUP-1", "title": "Livro 1"}
        )
        with self.assertRaises(HTTPError) as duplicate:
            self.request_json(
                "POST", "/api/books", {"tombo": "DUP-1", "title": "Livro 2"}
            )
        with duplicate.exception as response:
            self.assertEqual(response.code, 409)

    def test_http_student_crud_and_private_contact_listing(self):
        status, created = self.request_json(
            "POST",
            "/api/students",
            {
                "name": "Aluno HTTP Exemplo",
                "code": "HTTP-AL-001",
                "classroom": "7º ano B",
                "shift": "Vespertino",
                "guardian": "Responsável HTTP",
                "contact": "privado@example.test",
                "street": "Rua HTTP",
                "house_number": "15",
                "postal_code": "12345678",
                "neighborhood": "Centro",
            },
        )
        self.assertEqual(status, 201)
        student_id = created["student"]["id"]
        self.assertEqual(created["student"]["contact"], "privado@example.test")
        self.assertEqual(created["student"]["street"], "Rua HTTP")
        self.assertEqual(created["student"]["postal_code"], "12345-678")

        _, listing = self.request_json(
            "GET",
            f"/api/students?{urlencode({'q': '7º ano'})}",
        )
        self.assertEqual(listing["total"], 1)
        self.assertEqual(listing["students"][0]["id"], student_id)
        self.assertNotIn("contact", listing["students"][0])
        self.assertNotIn("street", listing["students"][0])

        _, detail = self.request_json("GET", f"/api/students/{student_id}")
        self.assertEqual(detail["student"]["contact"], "privado@example.test")
        self.assertEqual(detail["student"]["street"], "Rua HTTP")

        status, updated = self.request_json(
            "PUT",
            f"/api/students/{student_id}",
            {
                "name": "Aluno HTTP Atualizado",
                "code": "HTTP-AL-001",
                "shift": "Integral",
                "contact": "novo@example.test",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(updated["student"]["name"], "Aluno HTTP Atualizado")

        status, deleted = self.request_json("DELETE", f"/api/students/{student_id}")
        self.assertEqual(status, 200)
        self.assertTrue(deleted["deleted"])
        _, listing = self.request_json("GET", "/api/students")
        self.assertEqual(listing["total"], 0)

    def test_student_api_rejects_missing_name_and_duplicate_code(self):
        with self.assertRaises(HTTPError) as missing_name:
            self.request_json("POST", "/api/students", {"code": "NO-NAME"})
        with missing_name.exception as response:
            self.assertEqual(response.code, 400)
            self.assertIn("nome completo", response.read().decode("utf-8"))

        self.request_json("POST", "/api/students", {"name": "Aluno um", "code": "DUP-AL"})
        with self.assertRaises(HTTPError) as duplicate:
            self.request_json("POST", "/api/students", {"name": "Aluno dois", "code": "DUP-AL"})
        with duplicate.exception as response:
            self.assertEqual(response.code, 409)

    def test_http_loan_return_flow_exposes_student_and_updates_availability(self):
        _, book_result = self.request_json(
            "POST",
            "/api/books",
            {"tombo": "CHAT-RETURN-001", "title": "Livro para devolver"},
        )
        _, student_result = self.request_json(
            "POST",
            "/api/students",
            {"name": "Aluno da devolução", "code": "CHAT-RETURN-AL"},
        )
        student_id = student_result["student"]["id"]
        _, created = self.request_json(
            "POST",
            "/api/emprestimos",
            {
                "livro_id": book_result["book"]["id"],
                "aluno_id": student_id,
                "data_emprestimo": "2026-12-14",
                "data_entrega": "2026-12-21",
            },
        )
        _, loans = self.request_json("GET", "/api/emprestimos")

        self.assertEqual(loans["loans"][0]["student_id"], student_id)
        self.assertEqual(loans["loans"][0]["status"], "active")

        _, returned = self.request_json(
            "POST",
            f"/api/emprestimos/{created['loan']['id']}/devolver",
        )
        self.assertEqual(returned["loan"]["status"], "returned")
        _, available = self.request_json("GET", "/api/acervo/disponiveis")
        self.assertEqual(available["books"][0]["id"], book_result["book"]["id"])

    def test_chat_handoff_thread_can_be_created_answered_and_closed(self):
        _, student_result = self.request_json(
            "POST",
            "/api/students",
            {"name": "Aluno do atendimento", "code": "CHAT-HANDOFF-AL"},
        )
        _, staff_result = self.request_json(
            "POST",
            "/api/staff",
            {
                "name": "Bibliotecária do atendimento",
                "registration": "CHAT-HANDOFF-SERV",
                "cpf": "93541134780",
                "password": "Biblio@25",
                "position": "Bibliotecária",
                "phone": "(92) 99999-1234",
            },
        )
        student_id = student_result["student"]["id"]
        staff_id = staff_result["staff"]["id"]
        _, created = self.request_json(
            "POST",
            "/api/chat/atendimentos",
            {
                "student_id": student_id,
                "staff_id": staff_id,
                "book_title": "Livro solicitado",
                "message": "Posso renovar este livro?",
            },
        )
        handoff_id = created["handoff"]["id"]
        self.assertEqual(created["handoff"]["staff_phone"], "(92) 99999-1234")
        _, queue = self.request_json("GET", "/api/chat/atendimentos")
        self.assertEqual(queue["total"], 1)
        self.assertEqual(queue["handoffs"][0]["staff_id"], staff_id)

        _, other_staff = self.request_json(
            "POST",
            "/api/staff",
            {
                "name": "Outro servidor",
                "registration": "CHAT-HANDOFF-OUTRO",
                "cpf": "11144477735",
                "password": "Outro!34",
            },
        )
        with self.assertRaises(HTTPError) as wrong_staff:
            self.request_json(
                "POST",
                f"/api/chat/atendimentos/{handoff_id}/responder",
                {
                    "staff_id": other_staff["staff"]["id"],
                    "message": "Resposta de outro servidor.",
                },
            )
        with wrong_staff.exception as response:
            self.assertEqual(response.code, 403)

        self.request_json(
            "POST",
            f"/api/chat/atendimentos/{handoff_id}/mensagens",
            {"message": "Minha matrícula é CHAT-HANDOFF-AL."},
        )
        self.request_json(
            "POST",
            f"/api/chat/atendimentos/{handoff_id}/responder",
            {"staff_id": staff_id, "message": "Sim, consulte a data prevista."},
        )
        _, conversation = self.request_json(
            "GET",
            f"/api/chat/atendimentos/{handoff_id}",
        )
        self.assertEqual(conversation["handoff"]["status"], "open")
        self.assertEqual(len(conversation["handoff"]["messages"]), 3)
        self.assertEqual(conversation["handoff"]["messages"][-1]["sender_role"], "staff")

        with self.assertRaises(HTTPError) as active_staff_handoff:
            self.request_json("DELETE", f"/api/staff/{staff_id}")
        with active_staff_handoff.exception as response:
            self.assertEqual(response.code, 409)

        _, closed = self.request_json(
            "POST",
            f"/api/chat/atendimentos/{handoff_id}/encerrar",
            {"staff_id": staff_id},
        )
        self.assertEqual(closed["handoff"]["status"], "closed")
        _, queue = self.request_json("GET", "/api/chat/atendimentos")
        self.assertEqual(queue["total"], 0)

    def test_chat_answers_known_catalog_questions_without_ollama(self):
        with patch(
            "server.request_ollama_intent",
            side_effect=AssertionError("Known intents must not call Ollama"),
        ):
            _, result = self.request_json(
                "POST",
                "/api/chat",
                {"message": "Quais campos devo preencher para catalogar um livro?"},
            )
        self.assertIn("tombo", result["reply"])
        self.assertIn("ISBN", result["reply"])

    def test_chat_catalog_search_returns_matching_author_data_from_catalog(self):
        self.request_json(
            "POST",
            "/api/books",
            {
                "tombo": "CHAT-001",
                "title": "A árvore generosa",
                "author": "Shel Silverstein",
                "isbn": "9780000000042",
                "location": "Estante 4",
            },
        )
        self.request_json(
            "POST",
            "/api/books",
            {"title": "Outro livro", "author": "Outro Autor"},
        )

        _, result = self.request_json(
            "GET",
            f"/api/chat/acervo?{urlencode({'autor': 'shel silverstein'})}",
        )

        self.assertEqual(result["total"], 1)
        self.assertEqual(result["books"][0]["title"], "A árvore generosa")
        self.assertEqual(result["books"][0]["author"], "Shel Silverstein")
        self.assertNotIn("isbn", result["books"][0])
        self.assertNotIn("location", result["books"][0])

    def test_chat_uses_classification_but_returns_a_fixed_library_reply(self):
        with patch("server.request_ollama_intent", return_value="catalog_fields"):
            _, result = self.request_json(
                "POST",
                "/api/chat",
                {"message": "Pode me orientar sobre os dados?"},
            )
        self.assertEqual(
            result["reply"],
            "A ficha inclui tombo, título, autoria, responsabilidade secundária, edição, "
            "local e ano de publicação, editora, descrição física, ISBN, CDD, CDU, assunto "
            "e localização física. Confira os dados com a biblioteca antes de salvar.",
        )


if __name__ == "__main__":
    unittest.main()
