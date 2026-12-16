---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Next.js Server Action과 useActionState 폼"
notion_slug: nextjs-server-action-useactionstate-form
notion_date: 2026-12-16
notion_category: Frontend
notion_tags: Next.js, React 19, Server Actions, useActionState
notion_summary: Next.js App Router에서 폼은 Server Action과 React 19의 useActionState로 처리할 수 있다. 실패는 상태 객체로 돌려주고 성공은 redirect로 끝내는 패턴과, redirect를 try/catch 안에 두면 안 되는 이유, await cookies()와 useSearchParams의 Suspense 경계 같은 함정.
notion_published: false
source_notes:
  - knowledge/nextjs-app-router-patterns.md
source_hash: ad5c2f7e7909
generated_at: 2026-12-16T04:20:00Z
---

**폼 하나에 API 라우트와 클라이언트 상태를 따로 만들 필요는 없다.** App Router에서 로그인이나 구독 같은 폼을 만들 때 예전처럼 `onSubmit`에서 `fetch`를 부르고, 로딩과 에러 상태를 `useState`로 따로 관리하던 코드가 아직 많다. Server Action과 React 19의 `useActionState`를 함께 쓰면 그 세 가지가 한 흐름으로 묶인다.

## 실패는 반환하고 성공은 이동한다

Server Action은 파일 맨 위에 `'use server'`를 선언한 비동기 함수다. `useActionState`에 넘기면 첫 인자로 이전 상태를, 둘째 인자로 `FormData`를 받는다. 규칙은 단순하다. 실패하면 화면에 보여 줄 상태 객체를 반환하고, 성공하면 `redirect()`로 다른 페이지로 보낸다.

```tsx
// app/actions/subscribe.ts
'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export type SubscribeState = { error: string };

export async function subscribe(
  _prev: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  const email = String(formData.get('email') ?? '').trim();
  if (!email.includes('@')) {
    return { error: '이메일 형식을 확인해 주세요.' };
  }

  try {
    const res = await fetch('https://api.example.com/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) return { error: `요청 실패 (${res.status})` };
  } catch {
    return { error: '서버에 연결하지 못했습니다.' };
  }

  const jar = await cookies();
  jar.set('subscribed', '1', { httpOnly: true, secure: true, sameSite: 'lax' });

  redirect('/thanks');
}
```

여기서 두 줄이 눈에 띈다. 하나는 `await cookies()`다. Next.js 15부터 `cookies()`는 비동기라서 `await` 없이 쓰면 동작하지 않는다. 다른 하나는 `redirect()`의 위치다. `redirect()`는 내부적으로 예외를 던져 이동을 일으킨다. 그래서 `try` 블록 안에서 부르면 바로 아래 `catch`가 그 예외를 삼키고, 사용자는 성공했는데도 "서버에 연결하지 못했습니다"를 보게 된다. 네트워크 호출만 `try`로 감싸고 `redirect()`는 그 밖에 둔다.

## 클라이언트는 상태만 그린다

이제 폼 쪽은 액션을 연결하고 반환된 상태를 그리기만 하면 된다. `useActionState`는 현재 상태, 폼에 넘길 액션, 진행 중 여부를 차례로 돌려준다. 이 훅은 React 19에서 `useFormState`를 대체한다.

```tsx
// app/subscribe/page.tsx
'use client';

import { useActionState } from 'react';
import { subscribe, type SubscribeState } from '../actions/subscribe';

const initialState: SubscribeState = { error: '' };

export default function SubscribePage() {
  const [state, formAction, pending] = useActionState(subscribe, initialState);

  return (
    <form action={formAction}>
      <input name="email" type="email" required />
      {state.error && <p role="alert">{state.error}</p>}
      <button type="submit" disabled={pending}>
        {pending ? '보내는 중' : '구독하기'}
      </button>
    </form>
  );
}
```

`'use client'` 파일에서 Server Action을 import해도 실행은 서버에서 일어난다. 쿠키 설정이나 비밀 값이 필요한 호출을 클라이언트 번들에 넣지 않고 폼과 연결할 수 있는 이유가 이것이다.

## 쿼리스트링을 읽는 폼은 Suspense로 감싼다

초대 링크처럼 URL의 토큰을 읽어 폼을 채우는 경우 `useSearchParams()`를 쓰게 된다. 이 훅은 반드시 Suspense 경계 안에서 써야 한다. 페이지 컴포넌트는 경계만 두고, 실제로 파라미터를 읽는 부분을 안쪽 컴포넌트로 분리한다.

```tsx
'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

function JoinForm() {
  const params = useSearchParams();
  const code = params.get('code') ?? '';
  return <p>초대 코드: {code}</p>;
}

export default function JoinPage() {
  return (
    <Suspense fallback={<p>불러오는 중</p>}>
      <JoinForm />
    </Suspense>
  );
}
```

지금 프로젝트의 Server Action에서 `redirect(`를 검색해 `try` 블록 안에 들어 있는 호출이 있는지 확인해 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
