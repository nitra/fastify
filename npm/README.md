# @nitra/fastify

## Access-логи HTTP-запитів

Змінна `HTTP_LOG` керує логами Fastify `incoming request` / `request completed`:

| `HTTP_LOG` | Поведінка |
| --- | --- |
| не задано або `all` | як раніше: логуються всі запити (за замовчуванням) |
| `errors` | `request completed` лише для відповідей зі статусом 4xx/5xx (рівень `warn`) |
| `off` | access-логи вимкнені повністю |

Логи самого застосунку (`log.error`, `log.warn` тощо) від `HTTP_LOG` не залежать.
