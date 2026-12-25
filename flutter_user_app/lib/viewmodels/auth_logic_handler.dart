import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/supabase_service.dart';

mixin AuthLogicHandler {
  Future<bool> checkExistingUser(String name, String phone) async {
    return await SupabaseService.checkUserExists(name, phone);
  }

  Future<Map<String, dynamic>> authenticateUser({
    required String name,
    required String phone,
    required String entryCode,
    String email = '',
    String? deviceId,
    String? deviceModel,
    String? osVersion,
    bool forceLogout = false,
  }) async {
    return await SupabaseService.authenticateWithServer(
      name: name,
      phone: phone,
      entryCode: entryCode,
      email: email,
      deviceId: deviceId,
      deviceModel: deviceModel,
      osVersion: osVersion,
      forceLogout: forceLogout,
    );
  }

  String getErrorMessage(dynamic e) {
    if (e == null) return '알 수 없는 오류가 발생했습니다.';

    String errorMessage = "";
    if (e is AuthException) {
      errorMessage = "Auth Error: ${e.message} (${e.statusCode})";
    } else if (e is String) {
      errorMessage = e;
    } else {
      errorMessage = "$e";
    }

    if (errorMessage.contains('users_phone_key') ||
        errorMessage.contains('23505')) {
      return '이미 등록된 번호입니다. 이름을 확인하시거나 기존 정보로 로그인해 주세요.';
    }
    return errorMessage;
  }
}
