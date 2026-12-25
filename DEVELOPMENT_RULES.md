# 🧩 MasterTreeApp 개발 표준 및 작업 규칙 (DEVELOPMENT_RULES.md)

이 문서는 MasterTreeApp 프로젝트의 코드 품질 유지, 소스 유실 방지, 그리고 안정적인 개발 환경(Windows 11)을 보장하기 위한 **필수 준수 규칙**입니다.

## 0. 작업 전제 조건 및 환경 설정

- **0-1. [Git 백업]** 모든 작업 시작 전, 현재 상태를 GitHub 또는 로컬 Git에 반드시 백업(stash/commit)한다.
- **0-2. [Windows 11 환경 최적화]**
    - 터미널 명령어 실행 전 반드시 인코딩 설정(`chcp 65001`)을 확인하여 한글 깨짐을 방지한다.
    <!-- - 파일 경로 길어짐(Long Path) 이슈를 고려하여 절대 경로를 정확히 활용한다. -->
    - **Windows PowerShell 환경에서는 `grep` 대신 `Select-String`을 활용하여 검색의 정확도를 유지한다.**
- **0-3. [오류 사전 예방]** Import 에러, 린트(Lint) 에러, UI Overflow 에러 등을 설계 단계에서 미리 예측하고 예방하는 로직을 구현한다.
- **0-4. [소스 정합성 및 유실 방지]**
    - 작업 완료 후 GitHub의 백업본과 현재 수정한 소스의 차이(diff)를 분석한다.
    - 수정 대상 외의 코드가 의도치 않게 삭제되거나 불필요한 코드가 추가되지 않았는지 정합성을 최종 체크한다.
- **0-5. [필수 모듈 버전 확인 단계 (Pre-Work Version Gate)]**
    - 모든 작업(패키지 설치·코드 수정·빌드) 시작 전 **반드시** [TECH_STACK.md](TECH_STACK.md)에 정의된 기준 버전(`Flutter 3.50.4`, `Dart 3.14.4`, `Gradle 8.10.2`, `AGP 8.7.3`, `Kotlin 2.1.0`, `JDK 17`, `Node.js 18+`)과 `pubspec.yaml` / `package.json`의 모듈 버전을 먼저 확인한다.
    - 기준 버전과 불일치하거나 메이저 버전 변경이 필요한 경우, 임의 변경하지 말고 즉시 개발자에게 보고하고 승인을 받은 뒤 진행한다.

## 1. 코드 구조 및 모듈화 (Source Splitting)

- **1-1. [200줄 제한 원칙]** 단일 파일 소스가 **200줄**을 초과할 경우, 반드시 기능별/위젯별 소스 분리 작업을 진행한다.
- **1-2. [효율적 통신 및 콜백]** 소스 분리 시 부모-자식 간의 통신은 콜백(Callback)을 적절히 사용하여 로드 부하나 로직 오류를 유발하지 않아야 한다.
- **1-3. [분리 후 에러 체크]** 소스 분리 시 발생할 수 있는 Import 경로 문제(부모/자식), 린트 에러, UI 구조 붕괴(Overflow)를 사전에 체크하여 예방한다.

## 2. 작업 프로세스 (Task Workflow)

- **2-1. [작업 계획서 및 To-Do 작성 - 권한 및 경로 전략]**
    <!-- - 아티팩트 절대 경로(Absolute Path) 규칙과 작업 공간(Workspace) 간의 충돌 원인 분석에 따라, 아티팩트 전용 폴더의 쓰기 권한 제한 상황을 피하기 위해 계획서는 `/tmp/` 디렉토리에 우선 생성한다. -->
    <!-- - 계획서 작성이 완료되면 공식 경로인 `docs/plan/{task-slug}.md`로 파일을 이동시켜 정합성을 최종 확보한다. -->
    - 진행 상황에 따라 To-Do List를 하나씩 체크하며 작업 누락(Skip)을 원천 차단한다.
- **2-2. [Socratic Gate 통과]** 복잡한 요청의 경우, 구현 전 최소 3가지 이상의 전략적 질문을 통해 요구사항을 명확히 정의한다.
- **2-3. [컴파일 및 빌드 완결성]** 소스 수정 완료 후 단순히 코드만 작성하는 것이 아니라, 실제 컴파일 및 빌드 시 발생하는 모든 이슈를 제거하는 작업까지 마무리한다.

## 3. 코드 품질 (Clean Code)

- **3-1. [Clean Code 준수]** `@[skills/clean-code]` 규칙을 따르며, 과도한 엔지니어링을 피하고 직관적인 코드를 작성한다.
- **3-2. [린트 및 보안 체크]** 모든 작업 종료 전 `flutter analyze`와 보안 스캔 스크립트를 실행하여 'Critical' 블로커를 해결한다.

## 4. 빌드 및 인프라 설정 (Build & Infrastructure - Flutter 3.50.4 / Dart 3.14.4)

- **4-1. [표준 빌드 환경 고정 (Flutter 3.50.4 대응)]** 빌드 안정성과 플러그인 호환성을 위해 아래 기준 버전을 유지하며 **사전 승인 없이 임의 변경하지 않는다.**
    - **Flutter**: `3.50.4` (Stable, `D:\flutter_sdk_latest`) / **Dart**: `3.14.4` (`>=3.0.0 <4.0.0`)
    - **Java (JDK)**: `OpenJDK 17` (LTS, `17.0.17`)
    - **Gradle**: `8.10.2` (`android/gradle/wrapper/gradle-wrapper.properties`)
    - **Android Gradle Plugin (AGP)**: `8.7.3` (`android/settings.gradle`)
    - **Kotlin Gradle Plugin**: `2.1.0` (`android/settings.gradle`)
    - **Flutter Gradle Plugin**: `dev.flutter.flutter-plugin-loader` `1.0.0` (선언형 `plugins {}` 방식)
- **4-2. [버전 확인 및 임의 변경 금지]** 작업 전 `0-5` 단계에 따라 모듈·툴체인 버전을 반드시 확인하며, 기준 버전 변경이 필요할 경우 `TECH_STACK.md`와 본 문서를 함께 갱신한다.
- **4-3. [의존성 관리]** `supabase_flutter ^2.8.0`, `http ^1.2.2`, `fl_chart ^0.70.0`, `flutter_lints ^5.0.0` 등 `TECH_STACK.md`의 검증된 버전 범위를 준수하며, 구버전 `configurations.all { force ... }` 임시 우회 블록을 임의로 재도입하지 않는다.
- **4-4. [웹 관련 코드 격리 (Web Independence)]** `dart:html` 또는 `dart:ui_web`을 일반 위젯에서 직접 사용하지 않는다. 반드시 `WebUtils` 추상화 레이어(`web_utils_web.dart` / `web_utils_stub.dart`)를 사용하여 모바일 빌드 시 발생하는 컴파일 에러를 원천 차단한다.

## 5. 도구 오류 대응 및 우회 전략 (Tool Issue & Bypass Strategy)

- **5-1. [아티팩트 및 경로 충돌 우회]** `write_to_file` 또는 `multi_replace_file_content` 도구가 아티팩트 절대 경로 규칙과 충돌하거나 권한 문제로 실패할 경우, **PowerShell의 `Set-Content`** 명령어를 사용하여 파일을 생성/수정한다.
- **5-2. [스크립트 기반 파일 편집]** 전용 도구 사용이 불가능하거나 지연될 경우, PowerShell이나 Python 스크립트를 직접 작성 및 실행하여 파일 편집 작업을 완결시킨다. (예: `Out-File`, `Set-Content` 또는 Python `open().write()`)
- **5-3. [우회 시 정합성 유지]** 우회 방법을 사용할 때도 반드시 본 문서의 다른 규칙(0-4 소스 정합성 체크 등)을 준수하여 의도치 않은 코드 삭제가 발생하지 않도록 한다.

---

**주의:** 본 규칙을 어기는 작업 방식은 용납되지 않으며, 모든 에이전트(Antigravity)는 이 규칙을 최우선 순위로 설정한다.
