import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter/foundation.dart';
import 'constants.dart';

class ConfigService {
  /// Verify entry code via server API without exposing the actual code to the client
  static Future<bool> isValidEntryCode(String inputCode) async {
    final String trimmed = inputCode.trim();
    if (trimmed.isEmpty) return false;

    final String url = '${AppConstants.apiUrl}/settings/verify-entry-code';
    try {
      final http.Response response = await http.post(
        Uri.parse(url),
        headers: const <String, String>{'Content-Type': 'application/json'},
        body: jsonEncode(<String, String>{'entryCode': trimmed}),
      );
      if (response.statusCode == 200) {
        final dynamic dataRaw = jsonDecode(utf8.decode(response.bodyBytes));
        final Map<String, dynamic> data = Map<String, dynamic>.from(dataRaw as Map);
        if (data['success'] == true) {
          final dynamic isValid = (data['data'] as Map<dynamic, dynamic>?)?['isValid'];
          return isValid == true;
        }
      }
    } catch (e) {
      debugPrint('Error verifying entry code: $e');
    }
    return false;
  }
}
