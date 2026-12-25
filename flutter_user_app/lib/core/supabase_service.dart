import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'constants.dart';

class SupabaseService {
  static SupabaseClient get client => Supabase.instance.client;

  static bool get isLoggedIn => client.auth.currentSession != null;

  /// JWT 서명부(끝 32자)를 추출해 세션 고유 식별자로 사용
  /// (앞 20자는 고정 JWT 헤더이므로 세션 구분 불가)
  static String extractSessionId(String accessToken) {
    if (accessToken.isEmpty) return 'no_token';
    return accessToken.length > 32
        ? accessToken.substring(accessToken.length - 32)
        : accessToken;
  }

  /// Checks whether a user with matching name + phone exists via backend API (no PII exposed)
  static Future<bool> checkUserExists(String name, String phone) async {
    final Uri url = Uri.parse('${AppConstants.apiUrl}/users/check-status');
    final http.Response response = await http.post(
      url,
      headers: const <String, String>{'Content-Type': 'application/json'},
      body: jsonEncode(<String, String>{
        'name': name.trim(),
        'phone': phone.replaceAll('-', '').trim(),
      }),
    );

    if (response.statusCode == 200) {
      final Map<String, dynamic> body = Map<String, dynamic>.from(
        jsonDecode(utf8.decode(response.bodyBytes)) as Map,
      );
      if (body['success'] == true && body['data'] is Map) {
        return (body['data'] as Map)['exists'] == true;
      }
    }
    return false;
  }

  /// Authenticates or registers a user via backend API (no client-side hardcoded password)
  static Future<Map<String, dynamic>> authenticateWithServer({
    required String name,
    required String phone,
    required String entryCode,
    String email = '',
    String? deviceId,
    String? deviceModel,
    String? osVersion,
    bool forceLogout = false,
  }) async {
    final Uri url = Uri.parse('${AppConstants.apiUrl}/users/user-auth');
    final http.Response response = await http.post(
      url,
      headers: const <String, String>{'Content-Type': 'application/json'},
      body: jsonEncode(<String, dynamic>{
        'name': name.trim(),
        'phone': phone.replaceAll('-', '').trim(),
        'email': email.trim(),
        'entryCode': entryCode.trim(),
        'deviceId': deviceId,
        'deviceModel': deviceModel,
        'osVersion': osVersion,
        'forceLogout': forceLogout,
      }),
    );

    final Map<String, dynamic> body = Map<String, dynamic>.from(
      jsonDecode(utf8.decode(response.bodyBytes)) as Map,
    );

    if (response.statusCode != 200 || body['success'] != true) {
      final String? code = body['code']?.toString();
      if (code == 'status_pending' ||
          code == 'status_denied' ||
          code == 'status_expired') {
        throw code!;
      }
      if (code == 'ALREADY_LOGGED_IN') {
        final String model = body['deviceModel']?.toString() ?? '다른 기기';
        throw 'ALREADY_LOGGED_IN:$model';
      }
      throw body['message']?.toString() ?? '로그인에 실패했습니다.';
    }

    final Map<String, dynamic> data =
        Map<String, dynamic>.from(body['data'] as Map);
    final String refreshToken = data['refreshToken']?.toString() ?? '';
    if (refreshToken.isEmpty) {
      throw '세션 토큰을 발급받지 못했습니다.';
    }

    // Restore Supabase session on the client using the server-issued refresh token
    final AuthResponse authRes = await client.auth.setSession(refreshToken);
    final String activeAccessToken =
        authRes.session?.accessToken ?? client.auth.currentSession?.accessToken ?? '';

    // Sync final client JWT suffix with backend so session conflict detection stays exact
    if (activeAccessToken.isNotEmpty) {
      await _syncSessionWithServer(
        accessToken: activeAccessToken,
        deviceId: deviceId,
        deviceModel: deviceModel,
        osVersion: osVersion,
      );
    }

    return data;
  }

  static Future<void> _syncSessionWithServer({
    required String accessToken,
    String? deviceId,
    String? deviceModel,
    String? osVersion,
  }) async {
    try {
      final Uri url = Uri.parse('${AppConstants.apiUrl}/users/sync-session');
      await http.post(
        url,
        headers: <String, String>{
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $accessToken',
        },
        body: jsonEncode(<String, dynamic>{
          'deviceId': deviceId,
          'deviceModel': deviceModel,
          'osVersion': osVersion,
        }),
      );
    } catch (_) {
      // Non-critical: server already stored the initial session id
    }
  }

  /// Logout current session
  static Future<void> signOut() async {
    await client.auth.signOut();
  }

  /// Returns localized error messages
  static String mapAuthError(String error) {
    if (error.contains('Invalid login credentials')) {
      return '휴대폰 번호 또는 이름 정보가 올바르지 않습니다.';
    }
    return error;
  }

  /// Fetch all active trees
  static Future<List<Map<String, dynamic>>> fetchActiveTrees() async {
    final List<dynamic> response = await client
        .from('trees')
        .select<PostgrestList>('*')
        .eq('is_active', true)
        .order('order_index', ascending: true);

    return List<Map<String, dynamic>>.from(response);
  }

  /// Re-fetches the user status and session validity from public.users
  static Future<String> reloadUserStatus() async {
    final user = client.auth.currentUser;
    if (user == null) return 'pending';

    final Map<String, dynamic>? data = await client
        .from('users')
        .select<PostgrestMap?>('status, last_session_id')
        .eq('auth_id', user.id)
        .maybeSingle();

    if (data == null) return 'pending';

    // Session Conflict Check: Compare unique JWT signature suffix with last_session_id in DB
    final session = client.auth.currentSession;
    if (session != null) {
      final String shortId = extractSessionId(session.accessToken);
      final String? dbSessionId = data['last_session_id']?.toString();

      if (dbSessionId != null && dbSessionId != shortId) {
        // Someone else logged in! Force sign out.
        await signOut();
        return 'expired';
      }
    }

    final dynamic statusRaw = data['status'];
    return statusRaw?.toString() ?? 'pending';
  }
}
