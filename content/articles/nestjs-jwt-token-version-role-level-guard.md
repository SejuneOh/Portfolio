---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "NestJS JWT 토큰 버전과 역할 레벨 가드"
notion_slug: nestjs-jwt-token-version-role-level-guard
notion_date: 2026-12-17
notion_category: Backend
notion_tags: NestJS, TypeScript, JWT, Passport, Authorization
notion_summary: JWT는 발급하고 나면 서버가 되돌릴 수 없다. NestJS Passport JWT 전략의 validate에서 사용자 tokenVersion을 비교해 로그아웃 시 기존 토큰을 즉시 무효화하는 방법과, 역할을 숫자 레벨로 비교하는 RolesGuard 패턴.
notion_published: false
source_notes:
  - knowledge/nestjs-api-patterns.md
source_hash: d8f506cb3279
generated_at: 2026-12-17T04:11:37Z
---

**JWT는 한 번 발급하면 만료 전까지 서버가 거둘 수 없다.** 로그아웃 버튼을 눌러도 탈취된 토큰이 여전히 통과한다면 그 로그아웃은 클라이언트에서 토큰을 지운 것에 불과하다. NestJS에서 Passport JWT 전략을 쓰고 있다면 사용자 레코드에 숫자 하나를 더 두는 것으로 이 문제를 꽤 단순하게 막을 수 있다.

## 토큰에 버전을 싣는다

방법은 이렇다. 사용자 엔티티에 `tokenVersion` 정수 컬럼을 두고, 토큰을 발급할 때 그 값을 페이로드에 넣는다. 요청이 들어오면 JWT 전략의 `validate()`가 DB의 현재 값과 페이로드의 값을 비교한다. 로그아웃이나 비밀번호 변경 때 DB 값을 1 올리면, 그 전에 발급된 토큰은 서명이 멀쩡해도 전부 거부된다.

```typescript
// member-jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

export interface Member {
  id: number;
  active: boolean;
  sessionVersion: number;
}

@Injectable()
export class MemberService {
  private readonly store = new Map<number, Member>();

  async findActive(id: number): Promise<Member | undefined> {
    const m = this.store.get(id);
    return m?.active ? m : undefined;
  }

  async logoutEverywhere(id: number): Promise<void> {
    const m = this.store.get(id);
    if (m) m.sessionVersion += 1;
  }
}

interface AccessClaims {
  sub: number;
  ver: number;
}

@Injectable()
export class MemberJwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService, private readonly members: MemberService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: cfg.getOrThrow<string>('ACCESS_TOKEN_SECRET'),
    });
  }

  async validate(claims: AccessClaims): Promise<Member> {
    const member = await this.members.findActive(claims.sub);
    if (!member) throw new UnauthorizedException();
    if (member.sessionVersion !== claims.ver) {
      throw new UnauthorizedException('다시 로그인해 주세요.');
    }
    return member;
  }
}
```

예제는 저장소를 메모리 Map으로 대신했지만 실제로는 DB 조회 자리다. `validate()`가 반환한 값은 `request.user`가 된다. 비교를 위해 요청마다 사용자 조회가 한 번 생기는데, 어차피 활성 사용자인지 확인하려면 필요한 조회다. 로그아웃은 `logoutEverywhere()`처럼 버전을 1 올리는 것이 전부다.

이 방식은 블랙리스트 저장소 없이 동작한다. 대신 사용자 단위로만 끊을 수 있어서, 버전을 올리면 그 사용자의 모든 기기가 한꺼번에 로그아웃된다는 점은 알고 써야 한다.

## 역할은 숫자로 비교한다

인증을 통과했다면 다음은 권한이다. 역할을 문자열 목록으로 비교하면 엔드포인트마다 허용 역할을 전부 나열하게 된다. 역할마다 레벨 숫자를 매기고 "요구 레벨 이상인가"만 보면 비교가 단순해진다.

```typescript
// access-level.guard.ts
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export enum Grade { Reader = 'READER', Writer = 'WRITER', Owner = 'OWNER' }

const GRADE_RANK: Record<Grade, number> = {
  [Grade.Reader]: 1,
  [Grade.Writer]: 2,
  [Grade.Owner]: 3,
};

export const GRADES_KEY = 'grades';
export const AllowGrades = (...grades: Grade[]) => SetMetadata(GRADES_KEY, grades);

@Injectable()
export class AccessLevelGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Grade[] | undefined>(GRADES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!allowed || allowed.length === 0) return true;

    const user = ctx.switchToHttp().getRequest().user as { grade: Grade };
    const floor = Math.min(...allowed.map((g) => GRADE_RANK[g]));
    if (GRADE_RANK[user.grade] < floor) throw new ForbiddenException('권한이 부족합니다.');
    return true;
  }
}
```

`getAllAndOverride`는 메서드에 붙은 메타데이터를 먼저 보고, 없으면 클래스 것을 쓴다. 컨트롤러 전체에 기본 역할을 걸고 일부 메서드만 덮어쓸 수 있다. 가드는 `@UseGuards(AuthGuard('jwt'), AccessLevelGuard)` 순서로 건다. JWT 가드가 먼저 `request.user`를 채워야 레벨 가드가 읽을 수 있기 때문이다.

요구 레벨을 목록의 최솟값으로 잡기 때문에, 사실 데코레이터에는 가장 낮은 허용 역할 하나만 적어도 결과가 같다. 목록을 길게 나열한 코드가 있다면 그 의도가 "이 역할 이상"인지 "정확히 이 역할들"인지 한 번 확인할 만하다. 레벨 비교로는 후자를 표현할 수 없다.

지금 쓰는 JWT 전략의 `validate()`를 열어, 페이로드만 믿고 사용자 상태를 다시 확인하지 않는 곳이 있는지부터 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
