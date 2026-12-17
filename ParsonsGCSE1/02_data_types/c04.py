seconds = int(input("Enter a number of seconds: "))
# start
hours = seconds // 3600
seconds = seconds % 3600
minutes = seconds // 60
seconds = seconds % 60
hours = seconds / 3600 #distractor
# end
print(str(hours) + "h " + str(minutes) + "m " + str(seconds) + "s")
