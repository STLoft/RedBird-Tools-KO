# RedBird 도구상자 · 한국어

실리태번 확장 **RedBird Tools 0.6.94**에 한국어를 넣은 **비공식 수정판**입니다. 원본 제작자의 공식 한국어 배포판이 아니므로, 번역이나 이 수정판의 문제는 원본 저장소가 아니라 이 저장소에 알려 주세요.

- 원본: [RebBirdTD/SillyTavern-RedBird-Tools](https://github.com/RebBirdTD/SillyTavern-RedBird-Tools) (제작자 **RedBird**)
- 한국어 번역·수정: **STLoft**, 2026-12-24
- 수정판 버전: **0.6.94-ko.9** (원본 커밋 `97b3938c3056a322806cf67aef7f56d1b12c57f3` 기준)
- 원본 전체 안내: [중국어](README.upstream.zh.md) / [영어](README.en.md)

## 설치

1. 원본 RedBird Tools가 설치되어 있다면 먼저 끕니다. 같은 설정·명령·화면을 사용하므로 원본과 수정판을 동시에 켜지 마세요.
2. 실리태번의 **확장 › 확장 설치**에 아래 주소를 넣습니다.

   ```
   https://github.com/STLoft/RedBird-Tools-KO
   ```

3. 실리태번을 새로고침합니다. 확장 목록에 **RedBird 도구상자 · 한국어**가 표시됩니다.
4. 실리태번 언어가 한국어이면 자동으로 한국어가 적용됩니다. 다른 언어로 표시되면 **확장 › RedBird 도구상자 › 화면 › 언어 › 한국어**를 선택하세요. 언어 선택은 해당 브라우저에 저장됩니다.

## 시작하기

- 입력창 옆 마법봉의 **RedBird 도구상자** 또는 `/rbt`로 엽니다.
- **3열 UI는 새로 설치하면 꺼져 있습니다.** 확장 설정의 ‘3열 UI’, 마법봉의 ‘RedBird 3열 UI 열기’, 또는 `/rbt shell`로 켭니다. 끄면 실리태번 기본 UI로 돌아갑니다.
- 전용 테마는 **전역 도구상자 › 테마**에서 따로 고릅니다.
- 홈 화면의 **한 줄 캐릭터 수**는 검색창 옆 버튼에서 고릅니다. PC는 3~8개, 휴대폰은 1~4개이며 따로 기억합니다. 자리가 모자라면 고른 수보다 적게 보입니다.
- RedBird 화면의 글씨 크기는 왼쪽 메뉴 맨 아래 **⋯** 또는 확장 설정의 **화면** 칸에서 `−` `+`로 바꿉니다. 75~125%이며 브라우저마다 따로 기억합니다. 100%보다 작게 하면 버튼과 여백도 함께 줄어듭니다. 채팅 본문은 실리태번의 글꼴 크기를 따릅니다.
- 버튼·스위치의 강조 색상은 **전역 도구상자 › 테마 › 전역 테마**에서 바꿉니다. **테마 색**을 고르면 지금 쓰는 실리태번 테마의 인용문 색을 따라갑니다.
- 상단 메뉴나 화면 배치를 바꾸는 다른 확장, 사용자 CSS는 3열 UI·전용 테마와 겹칠 수 있습니다. 화면이 어색하면 그쪽을 먼저 꺼 보세요.

## 토글 구성

프리셋의 프롬프트 켜짐·꺼짐 조합을 이름 붙여 저장하고 골라서 적용합니다. **전역 도구상자 › 프리셋 › 프리셋 선택 › 프롬프트** 탭에 있습니다(Chat Completion 전용).

- **새 구성 저장**: 지금 켜짐·꺼짐 상태를 새 구성으로 저장합니다. 선택칸에서 구성을 고르면 바로 적용됩니다.
- 적용한 뒤 토글을 직접 바꾸면 **수정됨**이 표시되고 **구성 덮어쓰기** 버튼이 나옵니다. 이름 변경·삭제는 선택칸 목록의 연필·휴지통입니다.
- 구성은 프리셋마다 따로 보관하며 켜짐·꺼짐만 바꿉니다. 본문·순서·그룹·모델·API 설정은 그대로입니다. 구성에 없는 프롬프트는 지금 상태를 유지하고, 프리셋에서 없어진 프롬프트는 건너뛰고 알려 줍니다.
- **구성 저장과 프리셋 저장은 다릅니다.** 구성은 RedBird에만 저장됩니다. 프리셋 파일에 반영하려면 화면 위의 **저장**을 누르세요.
- 사용 중이 아닌 프리셋에서는 구성 목록을 보고 이름 변경·삭제·가져오기만 할 수 있습니다.
- **Custom Preset Manager에서 가져오기**: 그 확장의 토글 프리셋을 복사합니다. 원본은 바뀌지 않으며, 가져온 뒤에는 그 확장을 꺼도 됩니다. 채팅별 연결 프리셋은 가져오지 않습니다.
- 저장 위치: `data/사용자명/user/files/redbird-toggle-sets.json`

## 번역 범위

원본 번역 사전의 **2,179개 항목 전체**를 번역했습니다. 메뉴·도움말·오류·확인창·통계·슬래시 명령 도움말을 포함합니다. 한국어 자동 감지, 언어 선택, 단어 단위 줄바꿈도 추가했습니다.

캐릭터 이름·카드 원문·대화·로어북 내용·프리셋 본문 등 사용자 콘텐츠는 번역하지 않습니다.

## 업데이트

실리태번의 **확장 관리** 창에서 업데이트합니다. 자동 업데이트는 꺼져 있습니다.

RedBird 안의 업데이트 버튼은 이 수정판을 갱신하지 않고 안내만 표시합니다. 원본으로 바뀌어 한국어가 사라지는 것을 막기 위해서입니다. 원본의 새 버전은 번역을 합친 뒤 이 저장소에 반영됩니다.

설정은 원본과 같은 곳에 저장됩니다. 필요하면 도구상자의 백업 기능으로 먼저 내보내세요.

## 원본과 다른 점

- 홈 화면의 한 줄 캐릭터 수 설정(ko.2에서 추가): `src/shell/homeCols.ts`, `src/shell/Home.tsx`, `src/shell/shell.css`
- RedBird 글씨 크기 설정(ko.3에서 추가): `src/ui/fontSize.ts`, `scripts/font-scale.mjs`(빌드할 때 글자 크기·여백에 배율을 곱함), `src/ui/density.css`
- 강조 색상 ‘테마 색’(ko.5에서 추가): `src/core/themeAccent.ts`, `src/ui/themeAccent.css`, `src/look/look.ts`, `src/ui/pages/Looks.tsx`
- Simple Extension이 옮겨 놓은 확장 설정도 표시(ko.6에서 추가): `src/ext/movedBlocks.ts`, `src/ext/movedBlocks.css`, `src/ext/blocks.ts`
- 채팅 이동 버튼 진하기 설정(ko.7에서 추가): `src/ui/jumpOpacity.ts`, `src/shell/Shell.tsx`, `src/shell/shell.css`
- 상단바 자동 숨기기(ko.8에서 추가, 기본 꺼짐): `src/shell/navAuto.ts`, `src/core/navStep.ts`, `src/shell/older.ts`, `src/shell/shell.css`
- 토글 구성(ko.9에서 추가): `src/core/toggleSets.ts`, `src/preset/toggleSets.ts`, `src/preset/ToggleSetRow.tsx`, `src/preset/preset.css`
- 한국어 사전: `src/i18n/ko.json`
- 한국어 감지·선택: `src/i18n/i18n.ts`, `src/index.tsx`
- 한국어 줄바꿈 등 CSS: `src/i18n/korean.css`
- 자체 업데이트를 막고 안내로 대체: `src/tools/update.ts`
- 이름·목록 구분 기호 등 일부 표시 문구를 언어에 맞게 처리
- Windows에서 빌드할 때 `regex.ts`와 이름이 충돌하지 않도록 `src/ext/Regex.tsx`를 `RegexPanel.tsx`로 변경

## 빌드

```sh
npm ci --ignore-scripts
npm run build
npm test
```

원본의 새 문구가 한국어 사전에 없으면 영어, 영어도 없으면 원문으로 표시합니다.

## 라이선스

원본과 동일한 [AGPL-3.0](LICENSE)입니다. 수정한 소스 전체가 이 저장소에 들어 있습니다.
