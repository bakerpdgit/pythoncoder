record = input("Enter name,age,form: ")
# start
parts = record.split(",")
age = int(parts[1])
age = age + 1
print(parts[0] + " will be " + str(age) + " next birthday")
age = parts[1] + 1 #distractor
# end
