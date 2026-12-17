hour = int(input("What hour is it now (1-12)? "))
add = int(input("How many hours later? "))
# start
hour = hour + add
hour = (hour - 1) % 12
hour = hour + 1
hour = hour % 12 #distractor
# end
print("It will be " + str(hour) + " o'clock")
